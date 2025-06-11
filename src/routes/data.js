const express = require('express');
const router = express.Router();
const { db, createDefaultAdminTeam } = require('../config/db');
const { importData, getJsonData } = require('../utils/dataHelpers');

/**
 * @swagger
 * tags:
 *   - name: Data
 *     description: Data import APIs
 *   - name: Admin
 *     description: Super Admin APIs for comprehensive team management
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     ImportData:
 *       type: object
 *       required:
 *         - teamName
 *         - employees
 *         - groups
 *       properties:
 *         teamName:
 *           type: string
 *           description: Name of the team
 *         teamDescription:
 *           type: string
 *           description: Description of the team
 *         exportDate:
 *           type: string
 *           format: date-time
 *           description: Date when the data was exported
 *         employees:
 *           type: array
 *           items:
 *             type: object
 *             required:
 *               - name
 *               - email
 *             properties:
 *               name:
 *                 type: string
 *                 description: Name of the employee
 *               email:
 *                 type: string
 *                 description: Email of the employee
 *               position:
 *                 type: string
 *                 description: Position of the employee
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - skillId
 *                     - score
 *                   properties:
 *                     skillId:
 *                       type: string
 *                       description: ID of the skill
 *                     score:
 *                       type: number
 *                       description: Score of the skill
 *                     selfScore:
 *                       type: number
 *                       description: Employee self-assessment score of the skill
 *         groups:
 *           type: array
 *           items:
 *             type: object
 *             required:
 *               - id
 *               - name
 *               - skills
 *             properties:
 *               id:
 *                 type: string
 *                 description: ID of the group
 *               name:
 *                 type: string
 *                 description: Name of the group
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - id
 *                     - name
 *                   properties:
 *                     id:
 *                       type: string
 *                       description: ID of the skill
 *                     name:
 *                       type: string
 *                       description: Name of the skill
 *                     description:
 *                       type: string
 *                       description: Description of the skill
 */

/**
 * @swagger
 * /api/save:
 *   post:
 *     summary: Save team data - updates existing team if it already exists
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ImportData'
 *     responses:
 *       200:
 *         description: Data saved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 teamName:
 *                   type: string
 *                 employeeCount:
 *                   type: integer
 *                 groupCount:
 *                   type: integer
 *                 isUpdate:
 *                   type: boolean
 *                   description: True if the team was updated, false if it was created
 *             example:
 *               message: "Team data saved successfully"
 *               teamName: "Engineering Team"
 *               employeeCount: 5
 *               groupCount: 3
 *               isUpdate: false
 *       400:
 *         description: Invalid data format
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/save', (req, res) => {
  const data = req.body;
  
  if (!data || !data.teamName || !data.employees || !data.groups) {
    return res.status(400).json({ error: 'Invalid data format' });
  }

  // Process data and insert into database
  importData(data)
    .then((result) => {
      res.json({ 
        message: `Team data ${result.isUpdate ? 'updated' : 'saved'} successfully`,
        teamName: data.teamName,
        employeeCount: data.employees.length,
        groupCount: data.groups.length,
        isUpdate: result.isUpdate
      });
    })
    .catch(err => {
      res.status(500).json({ error: err.message });
    });
});

/**
 * @swagger
 * /api/reset:
 *   post:
 *     summary: Reset the database completely, removing all data
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: Database reset successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/reset', (req, res) => {
  db.serialize(() => {
    // Start transaction
    db.run('BEGIN TRANSACTION');
    
    // Delete all data from tables
    db.run('DELETE FROM employee_skills', err => {
      if (err) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: err.message });
      }
      
      db.run('DELETE FROM skills', err => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }
        
        db.run('DELETE FROM skill_groups', err => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: err.message });
          }
          
          db.run('DELETE FROM employees', err => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ error: err.message });
            }
            
            // Delete all teams EXCEPT the System Admin team
            db.run('DELETE FROM teams WHERE name != ?', ['System Admin'], err => {
              if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
              }
              
              db.run('COMMIT', err => {
                if (err) {
                  db.run('ROLLBACK');
                  return res.status(500).json({ error: err.message });
                }
                
                // Recreate admin team if it was accidentally deleted
                createDefaultAdminTeam().then(() => {
                  res.json({ 
                    message: 'Database reset successfully. All data has been deleted except System Admin team.'
                  });
                }).catch(adminErr => {
                  console.error('Failed to recreate admin team after reset:', adminErr.message);
                  res.json({ 
                    message: 'Database reset successfully. All data has been deleted except System Admin team.'
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});

/**
 * @swagger
 * /api/update-schema:
 *   post:
 *     summary: Update database schema to add exportDate column
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: Database schema updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/update-schema', (req, res) => {
  db.run('ALTER TABLE teams ADD COLUMN exportDate TEXT', (err) => {
    if (err) {
      // If the error is that the column already exists, that's fine
      if (err.message.includes('duplicate column name')) {
        return res.json({ message: 'Schema already updated. exportDate column already exists.' });
      }
      return res.status(500).json({ error: err.message });
    }
    
    res.json({ message: 'Database schema updated successfully. Added exportDate column to teams table.' });
  });
});

/**
 * @swagger
 * /api/teamData/{teamId}:
 *   get:
 *     summary: Get team data by team ID
 *     description: Returns team data with different levels of detail based on authentication. Super admin tokens (System Admin team) receive comprehensive data including passwords, manager scores, and self scores for all employees. Regular team tokens receive standard team data without sensitive information.
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Team ID
 *     responses:
 *       200:
 *         description: Team data (format varies based on authentication level)
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/ImportData'
 *                 - $ref: '#/components/schemas/SuperAdminTeamData'
 *       404:
 *         description: Team not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/teamData/:teamId', (req, res) => {
  const { teamId } = req.params;
  
  // Check if this is a super admin request (System Admin team ID = 1)
  const isSuperAdmin = req.team && req.team.id === 1;
  
  // Get team data - include password if super admin
  const teamQuery = isSuperAdmin 
    ? 'SELECT id, name as teamName, description, exportDate, password FROM teams WHERE id = ?'
    : 'SELECT id, name as teamName, exportDate FROM teams WHERE id = ?';
    
  db.get(teamQuery, [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get skill groups for the team
    db.all(`
      SELECT DISTINCT sg.id, sg.name, sg.short_name as shortName, sg.has_average as hasAverage, s.id as skillId, s.name as skill, s.description
      FROM skill_groups sg
      JOIN skills s ON s.group_id = sg.id
      JOIN employee_skills es ON es.skill_id = s.id
      JOIN employees e ON e.id = es.employee_id
      WHERE e.team_id = ?
    `, [teamId], (err, groupsWithSkills) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Handle empty results
      if (!groupsWithSkills || groupsWithSkills.length === 0) {
        // Return empty structure
        return res.json({
          teamName: team.teamName,
          groups: [],
          employees: [],
          exportDate: team.exportDate
        });
      }
      
      // Process groups and skills
      const groups = [];
      const groupMap = {};
      
      groupsWithSkills.forEach(item => {
        if (!groupMap[item.name]) {
          groupMap[item.name] = {
            id: item.id,
            name: item.name,
            shortName: item.shortName,
            hasAverage: item.hasAverage === 1,
            skills: []
          };
          groups.push(groupMap[item.name]);
        }
        
        // Check if skill already exists in the array
        const existingSkill = groupMap[item.name].skills.find(s => s.id === item.skillId);
        
        if (!existingSkill) {
          // Add skill as an object with name and description
          groupMap[item.name].skills.push({
            id: item.skillId,
            name: item.skill,
            description: item.description
          });
        }
      });
      
      // Get employees with skills - include password if super admin
      const employeeQuery = isSuperAdmin 
        ? `SELECT 
            e.id, 
            e.name as employee,
            e.email,
            e.position,
            e.password,
            s.id as skillId,
            s.name as skill,
            s.description as skillDescription,
            s.group_id,
            sg.name as groupName,
            es.score,
            es.selfScore
          FROM 
            employees e
          JOIN 
            employee_skills es ON e.id = es.employee_id
          JOIN 
            skills s ON es.skill_id = s.id
          JOIN 
            skill_groups sg ON s.group_id = sg.id
          WHERE 
            e.team_id = ?
          ORDER BY 
            e.id, s.id`
        : `SELECT 
            e.id, 
            e.name as employee,
            e.email,
            e.position, 
            s.id as skillId,
            s.name as skill,
            s.description as skillDescription,
            s.group_id,
            sg.name as groupName,
            es.score,
            es.selfScore
          FROM 
            employees e
          JOIN 
            employee_skills es ON e.id = es.employee_id
          JOIN 
            skills s ON es.skill_id = s.id
          JOIN 
            skill_groups sg ON s.group_id = sg.id
          WHERE 
            e.team_id = ?
          ORDER BY 
            e.id, s.id`;
            
      db.all(employeeQuery, [teamId], (err, employeeData) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        // Handle empty results
        if (!employeeData || employeeData.length === 0) {
          return res.json({
            teamName: team.teamName,
            groups: groups,
            employees: [],
            exportDate: team.exportDate
          });
        }
        
        // Process employees
        const employees = [];
        const employeeMap = {};
        
        employeeData.forEach(item => {
          if (!employeeMap[item.employee]) {
            const employeeObj = {
              id: item.id,
              name: item.employee,
              email: item.email,
              position: item.position,
              overallAverage: 0, // Will calculate later
              groupAverages: [],
              skills: []
            };
            
            // Add password if super admin
            if (isSuperAdmin && item.password) {
              employeeObj.password = item.password;
            }
            
            employeeMap[item.employee] = employeeObj;
            employees.push(employeeMap[item.employee]);
          }
          
          // Add skill to employee
          let rating = 'Novice';
          if (item.score >= 9) rating = 'Excellent';
          else if (item.score >= 7) rating = 'Advanced';
          else if (item.score >= 5) rating = 'Skilled';
          else if (item.score >= 3) rating = 'Intermediate';
          else if (item.score >= 1) rating = 'Beginner';
          
          const skillObj = {
            id: item.skillId,
            skill: item.skill,
            description: item.skillDescription,
            score: item.score,
            rating: rating,
            group: item.groupName
          };
          
          // Add detailed scores for super admin
          if (isSuperAdmin) {
            skillObj.managerScore = item.score;
            skillObj.selfScore = item.selfScore;
          } else {
            skillObj.selfScore = item.selfScore;
          }
          
          employeeMap[item.employee].skills.push(skillObj);
        });
        
        // Calculate overall averages and group averages
        employees.forEach(emp => {
          const totalScore = emp.skills.reduce((sum, skill) => sum + skill.score, 0);
          emp.overallAverage = Math.round(totalScore / emp.skills.length);
          
          // Calculate group averages
          const groupScores = {};
          const groupCounts = {};
          
          emp.skills.forEach(skill => {
            if (!groupScores[skill.group]) {
              groupScores[skill.group] = 0;
              groupCounts[skill.group] = 0;
            }
            
            groupScores[skill.group] += skill.score;
            groupCounts[skill.group]++;
          });
          
          // Add group averages to employee
          Object.keys(groupScores).forEach(group => {
            emp.groupAverages.push({
              groupName: group,
              average: Math.round(groupScores[group] / groupCounts[group])
            });
          });
        });
        
        // Create response object in the same format as data.json
        const result = {
          teamName: team.teamName,
          groups: groups,
          employees: employees,
          exportDate: team.exportDate
        };
        
        // Add additional fields for super admin
        if (isSuperAdmin) {
          result.teamId = team.id;
          result.teamDescription = team.description;
          result.teamPassword = team.password;
        }
        
        res.json(result);
      });
    });
  });
});

/**
 * @swagger
 * /api/admin/teamDetails/{teamId}:
 *   get:
 *     summary: Get comprehensive team details for super admin
 *     description: Returns detailed team information including team data, all employees with their complete information, and all skill groups and skills assigned to the team. This endpoint is designed for super admin use.
 *     tags: [Admin]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Team ID
 *         example: 1
 *     responses:
 *       200:
 *         description: Comprehensive team details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 team:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       description: Team ID
 *                     name:
 *                       type: string
 *                       description: Team name
 *                     description:
 *                       type: string
 *                       description: Team description
 *                     exportDate:
 *                       type: string
 *                       format: date-time
 *                       description: Team export date
 *                     password:
 *                       type: string
 *                       description: Team password
 *                 employees:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         description: Employee ID
 *                       name:
 *                         type: string
 *                         description: Employee name
 *                       email:
 *                         type: string
 *                         description: Employee email
 *                       position:
 *                         type: string
 *                         description: Employee position
 *                       password:
 *                         type: string
 *                         description: Employee password
 *                       overallAverage:
 *                         type: number
 *                         description: Overall skill average
 *                       groupAverages:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             groupName:
 *                               type: string
 *                               description: Skill group name
 *                             average:
 *                               type: number
 *                               description: Average score for this group
 *                       skills:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: integer
 *                               description: Skill ID
 *                             name:
 *                               type: string
 *                               description: Skill name
 *                             description:
 *                               type: string
 *                               description: Skill description
 *                             score:
 *                               type: number
 *                               description: Manager-assigned score
 *                             selfScore:
 *                               type: number
 *                               description: Self-assessment score
 *                             rating:
 *                               type: string
 *                               description: Skill rating level (0-Not Evaluated, 1-Novice, 2-Beginner, 3-Intermediate, 4-Competent, 5-Skilled, 6-Good, 7-Strong, 8-Very Strong, 9-Excellent)
 *                             group:
 *                               type: string
 *                               description: Skill group name
 *                             groupId:
 *                               type: integer
 *                               description: Skill group ID
 *                 skillGroups:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         description: Group ID
 *                       name:
 *                         type: string
 *                         description: Group name
 *                       shortName:
 *                         type: string
 *                         description: Group short name
 *                       hasAverage:
 *                         type: boolean
 *                         description: Whether group has average calculation
 *                       skills:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: integer
 *                               description: Skill ID
 *                             name:
 *                               type: string
 *                               description: Skill name
 *                             description:
 *                               type: string
 *                               description: Skill description
 *                 statistics:
 *                   type: object
 *                   properties:
 *                     totalEmployees:
 *                       type: integer
 *                       description: Total number of employees
 *                     totalSkillGroups:
 *                       type: integer
 *                       description: Total number of skill groups
 *                     totalSkills:
 *                       type: integer
 *                       description: Total number of skills
 *                     teamOverallAverage:
 *                       type: number
 *                       description: Team's overall skill average
 *             example:
 *               team:
 *                 id: 1
 *                 name: "Engineering Team"
 *                 description: "Software development team"
 *                 exportDate: "2024-03-20T10:00:00Z"
 *                 password: "team123"
 *               employees:
 *                 - id: 1
 *                   name: "John Doe"
 *                   email: "john.doe@example.com"
 *                   position: "Software Engineer"
 *                   password: "emp123"
 *                   overallAverage: 4.2
 *                   groupAverages:
 *                     - groupName: "Programming Languages"
 *                       average: 4.5
 *                   skills:
 *                     - id: 1
 *                       name: "JavaScript"
 *                       description: "Programming language"
 *                       score: 4
 *                       selfScore: 3
 *                       rating: "Skilled"
 *                       group: "Programming Languages"
 *                       groupId: 1
 *               skillGroups:
 *                 - id: 1
 *                   name: "Programming Languages"
 *                   shortName: "Lang"
 *                   hasAverage: true
 *                   skills:
 *                     - id: 1
 *                       name: "JavaScript"
 *                       description: "Programming language"
 *               statistics:
 *                 totalEmployees: 5
 *                 totalSkillGroups: 3
 *                 totalSkills: 15
 *                 teamOverallAverage: 4.1
 *       404:
 *         description: Team not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/admin/teamDetails/:teamId', (req, res) => {
  const { teamId } = req.params;
  
  // Get comprehensive team data
  db.get('SELECT id, name, description, exportDate, password FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get skill groups for the team
    db.all(`
      SELECT DISTINCT 
        sg.id, 
        sg.name, 
        sg.short_name as shortName, 
        sg.has_average as hasAverage, 
        s.id as skillId, 
        s.name as skill, 
        s.description
      FROM skill_groups sg
      JOIN skills s ON s.group_id = sg.id
      JOIN employee_skills es ON es.skill_id = s.id
      JOIN employees e ON e.id = es.employee_id
      WHERE e.team_id = ?
      ORDER BY sg.id, s.id
    `, [teamId], (err, groupsWithSkills) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Process groups and skills
      const skillGroups = [];
      const groupMap = {};
      
      groupsWithSkills.forEach(item => {
        if (!groupMap[item.name]) {
          groupMap[item.name] = {
            id: item.id,
            name: item.name,
            shortName: item.shortName,
            hasAverage: item.hasAverage === 1,
            skills: []
          };
          skillGroups.push(groupMap[item.name]);
        }
        
        // Check if skill already exists in the array
        const existingSkill = groupMap[item.name].skills.find(s => s.id === item.skillId);
        
        if (!existingSkill) {
          groupMap[item.name].skills.push({
            id: item.skillId,
            name: item.skill,
            description: item.description || ''
          });
        }
      });
      
      // Get employees with comprehensive details
      db.all(`
        SELECT 
          e.id, 
          e.name,
          e.email,
          e.position,
          e.password,
          s.id as skillId,
          s.name as skill,
          s.description as skillDescription,
          s.group_id as groupId,
          sg.name as groupName,
          es.score,
          es.selfScore
        FROM 
          employees e
        LEFT JOIN 
          employee_skills es ON e.id = es.employee_id
        LEFT JOIN 
          skills s ON es.skill_id = s.id
        LEFT JOIN 
          skill_groups sg ON s.group_id = sg.id
        WHERE 
          e.team_id = ?
        ORDER BY e.id, s.id
      `, [teamId], (err, employeeData) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        
        // Process employees
        const employees = [];
        const employeeMap = {};
        
        employeeData.forEach(item => {
          if (!employeeMap[item.name]) {
            employeeMap[item.name] = {
              id: item.id,
              name: item.name,
              email: item.email || '',
              position: item.position || '',
              password: item.password || '',
              overallAverage: 0,
              groupAverages: [],
              skills: []
            };
            employees.push(employeeMap[item.name]);
          }
          
          // Add skill to employee if skill exists
          if (item.skillId) {
            let rating = 'Not Evaluated';
            if (item.score >= 9) rating = 'Excellent';
            else if (item.score >= 8) rating = 'Very Strong';
            else if (item.score >= 7) rating = 'Strong';
            else if (item.score >= 6) rating = 'Good';
            else if (item.score >= 5) rating = 'Skilled';
            else if (item.score >= 4) rating = 'Competent';
            else if (item.score >= 3) rating = 'Intermediate';
            else if (item.score >= 2) rating = 'Beginner';
            else if (item.score >= 1) rating = 'Novice';
            
            employeeMap[item.name].skills.push({
              id: item.skillId,
              name: item.skill,
              description: item.skillDescription || '',
              score: item.score || 0,
              selfScore: item.selfScore || 0,
              rating: rating,
              group: item.groupName || '',
              groupId: item.groupId || 0
            });
          }
        });
        
        // Calculate averages and statistics
        let totalScoreSum = 0;
        let totalSkillCount = 0;
        
        employees.forEach(emp => {
          if (emp.skills.length > 0) {
            const totalScore = emp.skills.reduce((sum, skill) => sum + (skill.score || 0), 0);
            emp.overallAverage = Math.round((totalScore / emp.skills.length) * 100) / 100;
            
            totalScoreSum += totalScore;
            totalSkillCount += emp.skills.length;
            
            // Calculate group averages
            const groupScores = {};
            const groupCounts = {};
            
            emp.skills.forEach(skill => {
              if (skill.group && skill.score) {
                if (!groupScores[skill.group]) {
                  groupScores[skill.group] = 0;
                  groupCounts[skill.group] = 0;
                }
                
                groupScores[skill.group] += skill.score;
                groupCounts[skill.group]++;
              }
            });
            
            // Add group averages to employee
            Object.keys(groupScores).forEach(group => {
              emp.groupAverages.push({
                groupName: group,
                average: Math.round((groupScores[group] / groupCounts[group]) * 100) / 100
              });
            });
          }
        });
        
        // Calculate team statistics
        const teamOverallAverage = totalSkillCount > 0 ? 
          Math.round((totalScoreSum / totalSkillCount) * 100) / 100 : 0;
        
        const totalUniqueSkills = new Set(
          skillGroups.flatMap(group => group.skills.map(skill => skill.id))
        ).size;
        
        const statistics = {
          totalEmployees: employees.length,
          totalSkillGroups: skillGroups.length,
          totalSkills: totalUniqueSkills,
          teamOverallAverage: teamOverallAverage
        };
        
        // Create comprehensive response
        const result = {
          team: {
            id: team.id,
            name: team.name,
            description: team.description || '',
            exportDate: team.exportDate,
            password: team.password || ''
          },
          employees: employees,
          skillGroups: skillGroups,
          statistics: statistics
        };
        
        res.json(result);
      });
    });
  });
});

/**
 * @swagger
 * /api/admin/allEmployeesData:
 *   get:
 *     summary: Get comprehensive data for all employees with their skills, groups, and team information
 *     tags: [Admin]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: Comprehensive data for all employees
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     employees:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: integer
 *                           name:
 *                             type: string
 *                           email:
 *                             type: string
 *                           position:
 *                             type: string
 *                           password:
 *                             type: string
 *                           teams:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 id:
 *                                   type: integer
 *                                 name:
 *                                   type: string
 *                                 description:
 *                                   type: string
 *                                 password:
 *                                   type: string
 *                           overallAverage:
 *                             type: number
 *                           groupAverages:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 groupName:
 *                                   type: string
 *                                 average:
 *                                   type: number
 *                           skills:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 id:
 *                                   type: integer
 *                                 name:
 *                                   type: string
 *                                 description:
 *                                   type: string
 *                                 score:
 *                                   type: number
 *                                 selfScore:
 *                                   type: number
 *                                 explanation:
 *                                   type: string
 *                                 rating:
 *                                   type: string
 *                                   description: Skill rating level (0-Not Evaluated, 1-Novice, 2-Beginner, 3-Intermediate, 4-Competent, 5-Skilled, 6-Good, 7-Strong, 8-Very Strong, 9-Excellent)
 *                                 group:
 *                                   type: string
 *                                 groupId:
 *                                   type: integer
 *                                 source:
 *                                   type: string
 *                                   description: Indicates if skill comes from employee's team or admin team (team/admin)
 *                     allSkillGroups:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: integer
 *                           name:
 *                             type: string
 *                           shortName:
 *                             type: string
 *                           hasAverage:
 *                             type: boolean
 *                           source:
 *                             type: string
 *                             description: Indicates if group comes from a team or admin team (team/admin)
 *                           skills:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 id:
 *                                   type: integer
 *                                 name:
 *                                   type: string
 *                                 description:
 *                                   type: string
 *                     statistics:
 *                       type: object
 *                       properties:
 *                         totalEmployees:
 *                           type: integer
 *                         totalTeams:
 *                           type: integer
 *                         totalSkillGroups:
 *                           type: integer
 *                         totalSkills:
 *                           type: integer
 *                         overallSystemAverage:
 *                           type: number
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/admin/allEmployeesData', (req, res) => {
  // Get all employees with their team information
  db.all(`
    SELECT 
      e.id, 
      e.name,
      e.email,
      e.position,
      e.password,
      e.team_id,
      t.name as teamName,
      t.description as teamDescription,
      t.password as teamPassword
    FROM 
      employees e
    LEFT JOIN 
      teams t ON e.team_id = t.id
    ORDER BY e.id
  `, [], (err, employeesData) => {
    if (err) {
      return res.status(500).json({ 
        success: false, 
        error: err.message 
      });
    }
    
    if (employeesData.length === 0) {
      return res.json({
        success: true,
        message: 'No employees found in the system',
        data: {
          employees: [],
          allSkillGroups: [],
          statistics: {
            totalEmployees: 0,
            totalTeams: 0,
            totalSkillGroups: 0,
            totalSkills: 0,
            overallSystemAverage: 0
          }
        }
      });
    }
    
    // Get all skill groups and skills from all teams (including admin team)
    db.all(`
      SELECT DISTINCT 
        sg.id, 
        sg.name, 
        sg.short_name as shortName, 
        sg.has_average as hasAverage, 
        s.id as skillId, 
        s.name as skill, 
        s.description as skillDescription,
        'system' as source
      FROM skill_groups sg
      LEFT JOIN skills s ON s.group_id = sg.id
      ORDER BY sg.id, s.id
    `, [], (err, allSkillGroupsData) => {
      if (err) {
        return res.status(500).json({ 
          success: false, 
          error: err.message 
        });
      }
      
      // Process all skill groups
      const allSkillGroups = [];
      const groupMap = {};
      
      allSkillGroupsData.forEach(item => {
        if (!groupMap[item.id]) {
          groupMap[item.id] = {
            id: item.id,
            name: item.name,
            shortName: item.shortName,
            hasAverage: item.hasAverage === 1,
            source: item.source,
            skills: []
          };
          allSkillGroups.push(groupMap[item.id]);
        }
        
        // Add skill if it exists
        if (item.skillId) {
          const existingSkill = groupMap[item.id].skills.find(s => s.id === item.skillId);
          
          if (!existingSkill) {
            groupMap[item.id].skills.push({
              id: item.skillId,
              name: item.skill,
              description: item.skillDescription || ''
            });
          }
        }
      });
      
      // Get all employee skills with detailed information
      db.all(`
        SELECT 
          e.id as employeeId,
          s.id as skillId,
          s.name as skill,
          s.description as skillDescription,
          s.group_id as groupId,
          sg.name as groupName,
          es.score,
          es.selfScore,
          es.explanation,
          t.id as teamId,
          CASE 
            WHEN t.id = 1 THEN 'admin'
            ELSE 'team'
          END as source
        FROM 
          employees e
        LEFT JOIN 
          employee_skills es ON e.id = es.employee_id
        LEFT JOIN 
          skills s ON es.skill_id = s.id
        LEFT JOIN 
          skill_groups sg ON s.group_id = sg.id
        LEFT JOIN
          teams t ON e.team_id = t.id
        WHERE 
          es.skill_id IS NOT NULL
        ORDER BY e.id, s.id
      `, [], (err, employeeSkillsData) => {
        if (err) {
          return res.status(500).json({ 
            success: false, 
            error: err.message 
          });
        }
        
        // Process employees with their skills - merge by email
        const employees = [];
        const employeeMap = {};
        
        // Initialize employees - group by email
        employeesData.forEach(emp => {
          const email = emp.email || '';
          
          if (!employeeMap[email]) {
            // First occurrence of this email
            employeeMap[email] = {
              id: emp.id,
              name: emp.name,
              email: email,
              position: emp.position || '',
              password: emp.password || '',
              teams: [{
                id: emp.team_id,
                name: emp.teamName || '',
                description: emp.teamDescription || '',
                password: emp.teamPassword || ''
              }],
              overallAverage: 0,
              groupAverages: [],
              skills: []
            };
            employees.push(employeeMap[email]);
          } else {
            // Employee already exists, add team info if different
            const existingTeamIds = employeeMap[email].teams.map(t => t.id);
            if (!existingTeamIds.includes(emp.team_id)) {
              employeeMap[email].teams.push({
                id: emp.team_id,
                name: emp.teamName || '',
                description: emp.teamDescription || '',
                password: emp.teamPassword || ''
              });
            }
            
            // Update password if current one is empty and new one exists
            if (!employeeMap[email].password && emp.password) {
              employeeMap[email].password = emp.password;
            }
          }
        });
        
        // Add skills to employees - merge by email
        employeeSkillsData.forEach(item => {
          // Find employee by matching with any of their team memberships
          const employee = employees.find(emp => {
            return emp.teams.some(team => {
              // Get the employee data for this team to match
              const empData = employeesData.find(ed => ed.id === item.employeeId);
              return empData && empData.email === emp.email;
            });
          });
          
          if (employee) {
            let rating = 'Not Evaluated';
            if (item.score >= 9) rating = 'Excellent';
            else if (item.score >= 8) rating = 'Very Strong';
            else if (item.score >= 7) rating = 'Strong';
            else if (item.score >= 6) rating = 'Good';
            else if (item.score >= 5) rating = 'Skilled';
            else if (item.score >= 4) rating = 'Competent';
            else if (item.score >= 3) rating = 'Intermediate';
            else if (item.score >= 2) rating = 'Beginner';
            else if (item.score >= 1) rating = 'Novice';
            
            // Check if skill already exists (avoid duplicates)
            const existingSkill = employee.skills.find(s => s.id === item.skillId);
            
            if (!existingSkill) {
              employee.skills.push({
                id: item.skillId,
                name: item.skill,
                description: item.skillDescription || '',
                score: item.score || 0,
                selfScore: item.selfScore || 0,
                explanation: item.explanation || '',
                rating: rating,
                group: item.groupName || '',
                groupId: item.groupId || 0,
                source: item.source
              });
            }
          }
        });
        
        // Calculate averages and statistics
        let totalScoreSum = 0;
        let totalSkillCount = 0;
        let totalTeams = 0;
        
        employees.forEach(emp => {
          if (emp.skills.length > 0) {
            const totalScore = emp.skills.reduce((sum, skill) => sum + (skill.score || 0), 0);
            emp.overallAverage = Math.round((totalScore / emp.skills.length) * 100) / 100;
            
            totalScoreSum += totalScore;
            totalSkillCount += emp.skills.length;
            
            // Calculate group averages
            const groupScores = {};
            const groupCounts = {};
            
            emp.skills.forEach(skill => {
              if (skill.group && skill.score) {
                if (!groupScores[skill.group]) {
                  groupScores[skill.group] = 0;
                  groupCounts[skill.group] = 0;
                }
                
                groupScores[skill.group] += skill.score;
                groupCounts[skill.group]++;
              }
            });
            
            // Add group averages to employee
            Object.keys(groupScores).forEach(group => {
              emp.groupAverages.push({
                groupName: group,
                average: Math.round((groupScores[group] / groupCounts[group]) * 100) / 100
              });
            });
          }
        });
        
        // Count unique teams
        const uniqueTeams = new Set();
        employees.forEach(emp => {
          emp.teams.forEach(team => {
            uniqueTeams.add(team.id);
          });
        });
        totalTeams = uniqueTeams.size;
        
        // Calculate system statistics
        const overallSystemAverage = totalSkillCount > 0 ? 
          Math.round((totalScoreSum / totalSkillCount) * 100) / 100 : 0;
        
        const totalUniqueSkills = new Set(
          allSkillGroups.flatMap(group => group.skills.map(skill => skill.id))
        ).size;
        
        const statistics = {
          totalEmployees: employees.length,
          totalTeams: totalTeams,
          totalSkillGroups: allSkillGroups.length,
          totalSkills: totalUniqueSkills,
          overallSystemAverage: overallSystemAverage
        };
        
        // Create comprehensive response
        const result = {
          success: true,
          message: 'All employees data retrieved successfully',
          data: {
            employees: employees,
            allSkillGroups: allSkillGroups,
            statistics: statistics
          }
        };
        
        res.json(result);
      });
    });
  });
});

module.exports = router; 