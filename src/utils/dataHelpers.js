const fs = require('fs');
const { db } = require('../config/db');

// Employee skill add helper function
function addEmployeeSkill(employeeId, skillId, score) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score) VALUES (?, ?, ?)',
      [employeeId, skillId, score],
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
                db.run(
                  'INSERT OR IGNORE INTO skill_groups (name, short_name, has_average) VALUES (?, ?, ?)',
                  [group.name, group.shortName, group.hasAverage ? 1 : 0],
                  function(err) {
                    if (err) {
                      rejectGroup(err);
                      return;
                    }
                    resolveGroup({ 
                      id: this.lastID,
                      name: group.name 
                    });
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
                      'INSERT INTO employees (name, team_id, email, position) VALUES (?, ?, ?, ?)',
                      [employee.name, teamId, employee.email, employee.position],
                      function(err) {
                        if (err) {
                          rejectEmployee(err);
                          return;
                        }

                        const employeeId = this.lastID;

                        // All promises for skills
                        const skillPromises = employee.skills.map(skillData => {
                          return new Promise((resolveSkill, rejectSkill) => {
                            // Use group_id directly instead of mapping from name
                            const groupId = skillData.group_id || groupMap[skillData.group];
                            
                            if (!groupId) {
                              resolveSkill(); // Group not found, skip
                              return;
                            }

                            // Add skill or find existing one
                            db.get(
                              'SELECT id FROM skills WHERE name = ? AND group_id = ?',
                              [skillData.skill, groupId],
                              (err, skill) => {
                                if (err) {
                                  rejectSkill(err);
                                  return;
                                }

                                if (skill) {
                                  // Skill already exists, add score
                                  addEmployeeSkill(employeeId, skill.id, skillData.score)
                                    .then(resolveSkill)
                                    .catch(rejectSkill);
                                } else {
                                  // Add new skill
                                  db.run(
                                    'INSERT INTO skills (name, group_id) VALUES (?, ?)',
                                    [skillData.skill, groupId],
                                    function(err) {
                                      if (err) {
                                        rejectSkill(err);
                                        return;
                                      }

                                      const skillId = this.lastID;
                                      
                                      // Add employee-skill relationship
                                      addEmployeeSkill(employeeId, skillId, skillData.score)
                                        .then(resolveSkill)
                                        .catch(rejectSkill);
                                    }
                                  );
                                }
                              }
                            );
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