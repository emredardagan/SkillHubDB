const fs = require('fs');
const { db } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Employee skill add helper function
function addEmployeeSkill(employeeId, skillId, score, selfScore, explanation) {
  return new Promise((resolve, reject) => {
    if (selfScore === null) {
      // If selfScore is null, preserve existing selfScore or set to null for new records
      db.get(
        'SELECT selfScore FROM employee_skills WHERE employee_id = ? AND skill_id = ?',
        [employeeId, skillId],
        (err, existing) => {
          if (err) {
            reject(err);
            return;
          }
          
          const preservedSelfScore = existing ? existing.selfScore : null;
          
          db.run(
            'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score, selfScore, explanation) VALUES (?, ?, ?, ?, ?)',
            [employeeId, skillId, score, preservedSelfScore, explanation],
            err => {
              if (err) {
                reject(err);
              } else {
                resolve();
              }
            }
          );
        }
      );
    } else {
      // If selfScore is provided, use it
      db.run(
        'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score, selfScore, explanation) VALUES (?, ?, ?, ?, ?)',
        [employeeId, skillId, score, selfScore, explanation],
        err => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        }
      );
    }
  });
}

// Add skill helper function
function addSkill(skillId, skillName, groupId, description) {
  return new Promise((resolve, reject) => {
    // First check if skill exists
    db.get('SELECT id, name, description FROM skills WHERE id = ?', [skillId], (err, skill) => {
      if (err) {
        reject(err);
        return;
      }

      if (skill) {
        // Skill exists, update its name and description
        db.run(
          'UPDATE skills SET name = ?, description = ?, group_id = ? WHERE id = ?',
          [skillName, description, groupId, skillId],
          err => {
            if (err) {
              reject(err);
            } else {
              resolve(skillId);
            }
          }
        );
      } else {
        // Insert new skill
        db.run(
          'INSERT INTO skills (id, name, group_id, description) VALUES (?, ?, ?, ?)',
          [skillId, skillName, groupId, description],
          function(err) {
            if (err) {
              reject(err);
            } else {
              resolve(this.lastID);
            }
          }
        );
      }
    });
  });
}

// Data import function
async function importData(data) {
  return new Promise((resolve, reject) => {
    // Start transaction
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        // Check if team already exists
        db.get('SELECT id FROM teams WHERE name = ?', [data.teamName], (err, team) => {
          if (err) {
            db.run('ROLLBACK');
            reject(err);
            return;
          }

          const teamExists = !!team;
          let teamId;

          // Function to proceed with employee and skill import
          const processTeamData = () => {
            // If team exists, delete all related data first
            if (teamExists) {
              // Delete employee skills, skills, and employees for this team
              db.run('DELETE FROM employee_skills WHERE employee_id IN (SELECT id FROM employees WHERE team_id = ?)', [teamId], err => {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }

                db.run('DELETE FROM employees WHERE team_id = ?', [teamId], err => {
                  if (err) {
                    db.run('ROLLBACK');
                    reject(err);
                    return;
                  }

                  // Now proceed with adding groups, employees and skills
                  addGroupsAndEmployees();
                });
              });
            } else {
              // New team, just proceed with adding groups, employees and skills
              addGroupsAndEmployees();
            }
          };

          // Function to add skill groups and employees
          const addGroupsAndEmployees = () => {
            // 2. Add groups
            const groupPromises = data.groups.map((group, index) => {
              return new Promise((resolveGroup, rejectGroup) => {
                // Use indices array if available, otherwise use index + 1
                const groupId = group.indices && group.indices.length > 0 ? group.indices[0] : (index + 1);
                
                db.run(
                  'INSERT OR IGNORE INTO skill_groups (id, name, short_name, has_average) VALUES (?, ?, ?, ?)',
                  [groupId, group.name, group.shortName, group.hasAverage ? 1 : 0],
                  function(err) {
                    if (err) {
                      rejectGroup(err);
                      return;
                    }

                    // Add skills for this group
                    const skillPromises = group.skills.map((skill, skillIndex) => {
                      // Generate skill ID based on group and skill index
                      const skillId = groupId * 1000 + skillIndex + 1;
                      const skillDescription = skill.description || '';
                      return addSkill(skillId, skill.name, groupId, skillDescription);
                    });

                    Promise.all(skillPromises)
                      .then(() => {
                        resolveGroup({ 
                          id: groupId,
                          name: group.name,
                          skills: group.skills.map((skill, skillIndex) => ({
                            ...skill,
                            id: groupId * 1000 + skillIndex + 1
                          }))
                        });
                      })
                      .catch(rejectGroup);
                  }
                );
              });
            });

            Promise.all(groupPromises)
              .then(groups => {
                // Create skill name to ID mapping
                const skillMap = {};
                groups.forEach(group => {
                  group.skills.forEach(skill => {
                    skillMap[skill.name] = skill.id;
                  });
                });

                // 3. Add employees and skills
                const employeePromises = data.employees.map((employee, employeeIndex) => {
                  return new Promise((resolveEmployee, rejectEmployee) => {
                    // Generate employee ID
                    const employeeId = employeeIndex + 1;
                    
                    // Add employee
                    db.run(
                      'INSERT INTO employees (id, name, team_id, email, position, password) VALUES (?, ?, ?, ?, ?, ?)',
                      [employeeId, employee.name, teamId, employee.email, employee.position, employee.password || null],
                      function(err) {
                        if (err) {
                          rejectEmployee(err);
                          return;
                        }

                        const dbEmployeeId = this.lastID;

                        // All promises for skills
                        const skillPromises = employee.skills.map(skillData => {
                          return new Promise((resolveSkill, rejectSkill) => {
                            // Find skill ID by name
                            const skillId = skillMap[skillData.skillName];
                            
                            if (!skillId) {
                              rejectSkill(new Error(`Skill not found: ${skillData.skillName}`));
                              return;
                            }

                            // Add employee-skill relationship with explanation
                            // Only update score, keep existing selfScore or set to null for new records
                            addEmployeeSkill(dbEmployeeId, skillId, skillData.rating, null, skillData.explanation || '')
                              .then(resolveSkill)
                              .catch(rejectSkill);
                          });
                        });

                        Promise.all(skillPromises)
                          .then(() => resolveEmployee())
                          .catch(rejectEmployee);
                      }
                    );
                  });
                });

                Promise.all(employeePromises)
                  .then(() => {
                    db.run('COMMIT', err => {
                      if (err) {
                        reject(err);
                      } else {
                        resolve({ isUpdate: teamExists });
                      }
                    });
                  })
                  .catch(err => {
                    db.run('ROLLBACK');
                    reject(err);
                  });
              })
              .catch(err => {
                db.run('ROLLBACK');
                reject(err);
              });
          };

          // If team exists, use its ID
          if (teamExists) {
            teamId = team.id;
            // Update the exportDate and description if they exist in the data
            const updateFields = [];
            const updateValues = [];
            
            if (data.exportDate) {
              updateFields.push('exportDate = ?');
              updateValues.push(data.exportDate);
            }
            
            if (data.teamDescription !== undefined) {
              updateFields.push('description = ?');
              updateValues.push(data.teamDescription);
            }
            
            if (updateFields.length > 0) {
              updateValues.push(teamId);
              db.run(`UPDATE teams SET ${updateFields.join(', ')} WHERE id = ?`, updateValues, (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  reject(err);
                  return;
                }
                processTeamData();
              });
            } else {
              processTeamData();
            }
          } else {
            // Create a new team
            const exportDate = data.exportDate || null;
            const teamDescription = data.teamDescription || null;
            const teamPassword = data.teamPassword || null;
            db.run('INSERT INTO teams (name, description, exportDate, password) VALUES (?, ?, ?, ?)', [data.teamName, teamDescription, exportDate, teamPassword], function(err) {
              if (err) {
                db.run('ROLLBACK');
                reject(err);
                return;
              }
              teamId = this.lastID;
              processTeamData();
            });
          }
        });
      } catch (err) {
        db.run('ROLLBACK');
        reject(err);
      }
    });
  });
}

// Read data.json file
function getJsonData() {
  try {
    const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));
    return data;
  } catch (err) {
    console.error('Error reading data.json:', err.message);
    return null;
  }
}

module.exports = {
  addEmployeeSkill,
  importData,
  getJsonData
}; 