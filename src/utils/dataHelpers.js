const fs = require('fs');
const { db } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Employee skill add helper function
function addEmployeeSkill(employeeId, skillId, score, selfScore) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score, selfScore) VALUES (?, ?, ?, ?)',
      [employeeId, skillId, score, selfScore],
      err => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

// Add skill helper function
function addSkill(skillId, skillName, groupId) {
  return new Promise((resolve, reject) => {
    // First check if skill exists
    db.get('SELECT id FROM skills WHERE id = ?', [skillId], (err, skill) => {
      if (err) {
        reject(err);
        return;
      }

      if (skill) {
        // Skill already exists, return its ID
        resolve(skill.id);
      } else {
        // Insert new skill
        db.run(
          'INSERT INTO skills (id, name, group_id) VALUES (?, ?, ?)',
          [skillId, skillName, groupId],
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
            const groupPromises = data.groups.map(group => {
              return new Promise((resolveGroup, rejectGroup) => {
                // Parse group id to integer
                const groupId = parseInt(group.id);
                
                if (isNaN(groupId)) {
                  rejectGroup(new Error('Invalid group id: must be a number'));
                  return;
                }

                db.run(
                  'INSERT OR IGNORE INTO skill_groups (id, name, short_name, has_average) VALUES (?, ?, ?, ?)',
                  [groupId, group.name, group.shortName, group.hasAverage ? 1 : 0],
                  function(err) {
                    if (err) {
                      rejectGroup(err);
                      return;
                    }

                    // Add skills for this group
                    const skillPromises = group.skills.map(skill => {
                      return addSkill(skill.id, skill.name, groupId);
                    });

                    Promise.all(skillPromises)
                      .then(() => {
                        resolveGroup({ 
                          id: groupId,
                          name: group.name 
                        });
                      })
                      .catch(rejectGroup);
                  }
                );
              });
            });

            Promise.all(groupPromises)
              .then(groups => {
                // Group name -> group ID mapping
                const groupMap = groups.reduce((map, group) => {
                  map[group.name] = group.id;
                  return map;
                }, {});

                // 3. Add employees and skills
                const employeePromises = data.employees.map(employee => {
                  return new Promise((resolveEmployee, rejectEmployee) => {
                    // Add employee
                    db.run(
                      'INSERT INTO employees (id, name, team_id, email, position, password) VALUES (?, ?, ?, ?, ?, ?)',
                      [employee.id, employee.name, teamId, employee.email, employee.position, employee.password || null],
                      function(err) {
                        if (err) {
                          rejectEmployee(err);
                          return;
                        }

                        const employeeId = this.lastID;

                        // All promises for skills
                        const skillPromises = employee.skills.map(skillData => {
                          return new Promise((resolveSkill, rejectSkill) => {
                            // Parse skillId to integer
                            const skillId = parseInt(skillData.skillId);
                            
                            if (isNaN(skillId)) {
                              rejectSkill(new Error('Invalid skillId: must be a number'));
                              return;
                            }

                            // Add employee-skill relationship
                            addEmployeeSkill(employeeId, skillId, skillData.score, skillData.selfScore)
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
            // Update the exportDate if it exists in the data
            if (data.exportDate) {
              db.run('UPDATE teams SET exportDate = ? WHERE id = ?', [data.exportDate, teamId], (err) => {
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
            db.run('INSERT INTO teams (name, exportDate) VALUES (?, ?)', [data.teamName, exportDate], function(err) {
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