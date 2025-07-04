const fs = require('fs');
const { query } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Add employee skill helper function
async function addEmployeeSkill(employeeId, skillId, score, selfScore, explanation) {
  try {
    // Check if the employee-skill relationship already exists
    const existingRecord = await query(
      'SELECT * FROM employee_skills WHERE employee_id = $1 AND skill_id = $2',
      [employeeId, skillId]
    );

    if (existingRecord.rows.length > 0) {
      // Update existing record
      await query(
        'UPDATE employee_skills SET score = $1, self_score = $2, explanation = $3 WHERE employee_id = $4 AND skill_id = $5',
        [score, selfScore, explanation, employeeId, skillId]
      );
    } else {
      // Insert new record
      await query(
        'INSERT INTO employee_skills (employee_id, skill_id, score, self_score, explanation) VALUES ($1, $2, $3, $4, $5)',
        [employeeId, skillId, score, selfScore, explanation]
      );
    }
  } catch (err) {
    throw err;
  }
}

// Add or get skill group helper function
async function addOrGetSkillGroup(groupName, shortName, hasAverage, teamId) {
  try {
    // Check if group already exists for this team
    const existingGroup = await query(
      'SELECT id FROM skill_groups WHERE name = $1 AND team_id = $2', 
      [groupName, teamId]
    );
    
    if (existingGroup.rows.length > 0) {
      // Group exists, return its ID
      return existingGroup.rows[0].id;
    } else {
      // Create new group
      const result = await query(
        'INSERT INTO skill_groups (name, short_name, has_average, team_id) VALUES ($1, $2, $3, $4) RETURNING id',
        [groupName, shortName, hasAverage, teamId]
      );
      return result.rows[0].id;
    }
  } catch (err) {
    throw err;
  }
}

// Add or get skill helper function
async function addOrGetSkill(skillName, groupId, description) {
  try {
    // Check if skill already exists in this group
    const existingSkill = await query(
      'SELECT id FROM skills WHERE name = $1 AND group_id = $2', 
      [skillName, groupId]
    );
    
    if (existingSkill.rows.length > 0) {
      // Skill exists, return its ID
      return existingSkill.rows[0].id;
    } else {
      // Create new skill
      const result = await query(
        'INSERT INTO skills (name, group_id, description) VALUES ($1, $2, $3) RETURNING id',
        [skillName, groupId, description]
      );
      return result.rows[0].id;
    }
  } catch (err) {
    throw err;
  }
}

// Data import function
async function importData(data) {
  try {
    // Start transaction
    await query('BEGIN');

    // Check if team already exists
    const teamResult = await query('SELECT id FROM teams WHERE name = $1', [data.teamName]);
    
    const teamExists = teamResult.rows.length > 0;
    let teamId;

    if (teamExists) {
      teamId = teamResult.rows[0].id;
      
      // Delete employee skills, skills, and employees for this team
      await query('DELETE FROM employee_skills WHERE employee_id IN (SELECT id FROM employees WHERE team_id = $1)', [teamId]);
      await query('DELETE FROM employees WHERE team_id = $1', [teamId]);
      await query('DELETE FROM skills WHERE group_id IN (SELECT id FROM skill_groups WHERE team_id = $1)', [teamId]);
      await query('DELETE FROM skill_groups WHERE team_id = $1', [teamId]);
      
      // Update team data
      const teamDescription = data.teamDescription || '';
      const exportDate = data.exportDate || new Date().toISOString();
      
      await query(
        'UPDATE teams SET description = $1, export_date = $2 WHERE id = $3',
        [teamDescription, exportDate, teamId]
      );
    } else {
      // Create new team
      const teamDescription = data.teamDescription || '';
      const exportDate = data.exportDate || new Date().toISOString();
      const teamPassword = uuidv4().substring(0, 8);
      
      const newTeamResult = await query(
        'INSERT INTO teams (name, description, export_date, password) VALUES ($1, $2, $3, $4) RETURNING id',
        [data.teamName, teamDescription, exportDate, teamPassword]
      );
      teamId = newTeamResult.rows[0].id;
    }

    // Process groups and skills first
    const skillMap = {}; // Map skill names to IDs
    
    for (const group of data.groups) {
      const groupId = await addOrGetSkillGroup(group.name, group.shortName, group.hasAverage, teamId);
      
      for (const skill of group.skills) {
        const skillId = await addOrGetSkill(skill.name, groupId, skill.description || '');
        skillMap[skill.name] = skillId;
      }
    }

    // Process employees
    for (const employee of data.employees) {
      // Add employee
      const employeeResult = await query(
        'INSERT INTO employees (name, team_id, email, position, password) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [employee.name, teamId, employee.email, employee.position, employee.password || null]
      );
      const employeeId = employeeResult.rows[0].id;

      // Add employee skills
      if (employee.skills && Array.isArray(employee.skills)) {
        for (const skillData of employee.skills) {
          const skillId = skillMap[skillData.skillName];
          
          if (!skillId) {
            throw new Error(`Skill not found: ${skillData.skillName}`);
          }

          await addEmployeeSkill(employeeId, skillId, skillData.rating, skillData.selfScore || null, skillData.explanation || '');
        }
      }
    }

    // Commit transaction
    await query('COMMIT');
    
    return { 
      success: true, 
      teamId: teamId, 
      isUpdate: teamExists 
    };
  } catch (err) {
    // Rollback transaction
    await query('ROLLBACK');
    throw err;
  }
}

// Get JSON data function (simplified for basic functionality)
function getJsonData() {
  try {
    const data = fs.readFileSync('data.json', 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading data.json:', err.message);
    return null;
  }
}

module.exports = {
  importData,
  getJsonData,
  addEmployeeSkill,
  addOrGetSkillGroup,
  addOrGetSkill
}; 