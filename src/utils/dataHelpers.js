const fs = require('fs');
const { db } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Add employee skill helper function
function addEmployeeSkill(employeeId, skillId, score, selfScore, explanation) {
  return new Promise((resolve, reject) => {
    // Check if the employee-skill relationship already exists
    db.get(
      'SELECT * FROM employee_skills WHERE employee_id = ? AND skill_id = ?',
      [employeeId, skillId],
      (err, existingRecord) => {
        if (err) {
          reject(err);
          return;
        }

        if (existingRecord) {
          // Update existing record
          db.run(
            'UPDATE employee_skills SET score = ?, selfScore = ?, explanation = ? WHERE employee_id = ? AND skill_id = ?',
            [score, selfScore, explanation, employeeId, skillId],
            err => {
              if (err) {
                reject(err);
              } else {
                resolve();
              }
            }
          );
        } else {
          // Insert new record
          db.run(
            'INSERT INTO employee_skills (employee_id, skill_id, score, selfScore, explanation) VALUES (?, ?, ?, ?, ?)',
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
      }
    );
  });
}

// Add or get skill group helper function
function addOrGetSkillGroup(groupName, shortName, hasAverage) {
  return new Promise((resolve, reject) => {
    // Check if group already exists
    db.get('SELECT id FROM skill_groups WHERE name = ?', [groupName], (err, existingGroup) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (existingGroup) {
        // Group exists, return its ID
        resolve(existingGroup.id);
      } else {
        // Create new group
        db.run(
          'INSERT INTO skill_groups (name, short_name, has_average) VALUES (?, ?, ?)',
          [groupName, shortName, hasAverage ? 1 : 0],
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

// Add or get skill helper function
function addOrGetSkill(skillName, groupId, description) {
  return new Promise((resolve, reject) => {
    // Check if skill already exists in this group
    db.get('SELECT id FROM skills WHERE name = ? AND group_id = ?', [skillName, groupId], (err, existingSkill) => {
      if (err) {
        reject(err);
        return;
      }
      
      if (existingSkill) {
        // Skill exists, return its ID
        resolve(existingSkill.id);
      } else {
        // Create new skill
        db.run(
          'INSERT INTO skills (name, group_id, description) VALUES (?, ?, ?)',
          [skillName, groupId, description],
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
          const addGroupsAndEmployees = async () => {
            try {
              // 1. Process groups and skills first
              const skillMap = {}; // Map skill names to IDs
              
              for (const group of data.groups) {
                const groupId = await addOrGetSkillGroup(group.name, group.shortName, group.hasAverage);
                
                for (const skill of group.skills) {
                  const skillId = await addOrGetSkill(skill.name, groupId, skill.description || '');
                  skillMap[skill.name] = skillId;
                }
              }

              // 2. Process employees
              for (const employee of data.employees) {
                // Add employee (auto-increment ID)
                const employeeId = await new Promise((resolve, reject) => {
                  db.run(
                    'INSERT INTO employees (name, team_id, email, position, password) VALUES (?, ?, ?, ?, ?)',
                    [employee.name, teamId, employee.email, employee.position, employee.password || null],
                    function(err) {
                      if (err) {
                        reject(err);
                      } else {
                        resolve(this.lastID);
                      }
                    }
                  );
                });

                // Add employee skills
                for (const skillData of employee.skills) {
                  const skillId = skillMap[skillData.skillName];
                  
                  if (!skillId) {
                    throw new Error(`Skill not found: ${skillData.skillName}`);
                  }

                  await addEmployeeSkill(employeeId, skillId, skillData.rating, null, skillData.explanation || '');
                }
              }

              // Commit transaction
              db.run('COMMIT', err => {
                if (err) {
                  reject(err);
                } else {
                  resolve({ isUpdate: teamExists });
                }
              });

            } catch (err) {
              db.run('ROLLBACK');
              reject(err);
            }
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