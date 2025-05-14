const express = require('express');
const router = express.Router();
const { db } = require('../config/db');
const { importData, getJsonData } = require('../utils/dataHelpers');

/**
 * @swagger
 * tags:
 *   name: Data
 *   description: Data import APIs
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
 */

/**
 * @swagger
 * /api/save:
 *   post:
 *     summary: Save team data - updates existing team if it already exists
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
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
 *     summary: Reset the database and reimport all data from data.json
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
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
 *                 teamsImported:
 *                   type: integer
 *                 employeesImported:
 *                   type: integer
 *                 skillsImported:
 *                   type: integer
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/reset', (req, res) => {
  try {
    db.serialize(() => {
      // Start transaction
      db.run('BEGIN TRANSACTION');
      
      // Delete all data from tables
      db.run('DELETE FROM employee_skills', err => {
        if (err) throw err;
        
        db.run('DELETE FROM skills', err => {
          if (err) throw err;
          
          db.run('DELETE FROM skill_groups', err => {
            if (err) throw err;
            
            db.run('DELETE FROM employees', err => {
              if (err) throw err;
              
              db.run('DELETE FROM teams', err => {
                if (err) throw err;
                
                // Import teams from data.json
                const dataJson = getJsonData();
                if (!dataJson) {
                  db.run('ROLLBACK');
                  return res.status(500).json({ error: 'Error reading data.json' });
                }
                
                let teamsImported = 0;
                let employeesImported = 0;
                let skillsImported = 0;
                
                // Process each team with all its data
                const processAllData = async () => {
                  try {
                    for (const teamData of dataJson) {
                      await importData(teamData);
                      teamsImported++;
                    }
                    
                    db.run('COMMIT', err => {
                      if (err) throw err;
                      
                      // Count employees and skills
                      db.get('SELECT COUNT(*) as count FROM employees', (err, empResult) => {
                        if (err) throw err;
                        
                        db.get('SELECT COUNT(*) as count FROM employee_skills', (err, skillResult) => {
                          if (err) throw err;
                          
                          res.json({ 
                            message: 'Database reset successfully and all data imported', 
                            teamsImported,
                            employeesImported: empResult.count,
                            skillsImported: skillResult.count
                          });
                        });
                      });
                    });
                  } catch (err) {
                    db.run('ROLLBACK');
                    throw err;
                  }
                };
                
                processAllData().catch(err => {
                  db.run('ROLLBACK');
                  res.status(500).json({ error: err.message });
                });
              });
            });
          });
        });
      });
    });
  } catch (err) {
    db.run('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/reset-database:
 *   post:
 *     summary: Completely reset the database without importing any data
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Database completely reset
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
router.post('/reset-database', (req, res) => {
  try {
    db.serialize(() => {
      // Start transaction
      db.run('BEGIN TRANSACTION');
      
      // Delete all data from tables
      db.run('DELETE FROM employee_skills', err => {
        if (err) throw err;
        
        db.run('DELETE FROM skills', err => {
          if (err) throw err;
          
          db.run('DELETE FROM skill_groups', err => {
            if (err) throw err;
            
            db.run('DELETE FROM employees', err => {
              if (err) throw err;
              
              db.run('DELETE FROM teams', err => {
                if (err) throw err;
                
                db.run('COMMIT', err => {
                  if (err) throw err;
                  
                  res.json({ 
                    message: 'Database completely reset. All data deleted.'
                  });
                });
              });
            });
          });
        });
      });
    });
  } catch (err) {
    db.run('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/update-schema:
 *   post:
 *     summary: Update database schema to add exportDate column
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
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
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Team ID
 *     responses:
 *       200:
 *         description: Team data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ImportData'
 *       404:
 *         description: Team not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/teamData/:teamId', (req, res) => {
  const { teamId } = req.params;
  
  // Get team data
  db.get('SELECT id, name as teamName, exportDate FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get skill groups for the team
    db.all(`
      SELECT DISTINCT sg.id, sg.name, sg.short_name as shortName, sg.has_average as hasAverage, s.name as skill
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
            name: item.name,
            shortName: item.shortName,
            hasAverage: item.hasAverage === 1,
            skills: []
          };
          groups.push(groupMap[item.name]);
        }
        
        if (!groupMap[item.name].skills.includes(item.skill)) {
          groupMap[item.name].skills.push(item.skill);
        }
      });
      
      // Get employees with skills
      db.all(`
        SELECT 
          e.id, 
          e.name as employee, 
          AVG(es.score) as overallAverage,
          s.name as skill,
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
        GROUP BY 
          e.id, s.id
      `, [teamId], (err, employeeData) => {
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
            employeeMap[item.employee] = {
              employee: item.employee,
              overallAverage: 0, // Will calculate later
              groupAverages: [],
              skills: []
            };
            employees.push(employeeMap[item.employee]);
          }
          
          // Add skill to employee
          let rating = 'Novice';
          if (item.score >= 9) rating = 'Excellent';
          else if (item.score >= 7) rating = 'Advanced';
          else if (item.score >= 5) rating = 'Skilled';
          else if (item.score >= 3) rating = 'Intermediate';
          else if (item.score >= 1) rating = 'Beginner';
          
          employeeMap[item.employee].skills.push({
            skill: item.skill,
            score: item.score,
            selfScore: item.selfScore,
            rating: rating,
            group: item.groupName
          });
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
        
        res.json(result);
      });
    });
  });
});

module.exports = router; 