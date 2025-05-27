const express = require('express');
const router = express.Router();
const { db } = require('../config/db');

/**
 * @swagger
 * tags:
 *   name: Teams
 *   description: Teams related APIs
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Team:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Team ID
 *         name:
 *           type: string
 *           description: Team name
 *         description:
 *           type: string
 *           description: Team description
 *         exportDate:
 *           type: string
 *           format: date-time
 *           description: Date when the team data was exported
 *     TeamGroup:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Group ID
 *           example: 1
 *         name:
 *           type: string
 *           description: Group name
 *           example: "Frontend Team"
 *         skills:
 *           type: array
 *           description: List of skills associated with the group
 *           items:
 *             type: object
 *             properties:
 *               id:
 *                 type: integer
 *                 description: Skill ID
 *                 example: 1
 *               name:
 *                 type: string
 *                 description: Skill name
 *                 example: "React"
 *               description:
 *                 type: string
 *                 description: Skill description
 *                 example: "A JavaScript library for building user interfaces"
 */

/**
 * @swagger
 * /api/teams:
 *   get:
 *     summary: Lists all teams
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: List of teams
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 teams:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Team'
 *             example:
 *               teams:
 *                 - id: 1
 *                   name: "Engineering Team"
 *                   description: "Software development team"
 *                   exportDate: "2024-03-20T10:00:00Z"
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/', (req, res) => {
  // Get teams from database
  db.get('SELECT COUNT(*) as count FROM teams', (err, result) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    // Teams exist, query them
    db.all('SELECT id, name, description, exportDate, password FROM teams', (err, teams) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({ teams });
    });
  });
});

/**
 * @swagger
 * /api/teams/{teamId}/employees:
 *   get:
 *     summary: Get all employees of a team
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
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
 *         description: List of employees
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employees:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Employee'
 *                 exportDate:
 *                   type: string
 *                   format: date-time
 *                   description: Date when the data was exported
 *             example:
 *               employees:
 *                 - id: 1
 *                   name: "John Doe"
 *                   teamId: 1
 *                   email: "john.doe@example.com"
 *                   position: "Software Engineer"
 *               exportDate: "2024-03-20T10:00:00Z"
 *       401:
 *         description: Unauthorized access
 *       404:
 *         description: Team not found
 *       500:
 *         description: Server error
 */
router.get('/:teamId/employees', (req, res) => {
  const { teamId } = req.params;
  
  // First get the team to access its exportDate
  db.get('SELECT * FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get the team's employees
    db.all(`
      SELECT 
        id, 
        name, 
        team_id as teamId, 
        IFNULL(email, '') as email, 
        IFNULL(position, '') as position
      FROM employees 
      WHERE team_id = ?
    `, [teamId], (err, employees) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Use the team's exportDate or current date if not available
      const exportDate = team.exportDate || new Date().toISOString();
      
      res.json({ 
        employees,
        exportDate
      });
    });
  });
});

/**
 * @swagger
 * /api/teams/{teamId}/employees-with-password:
 *   get:
 *     summary: Get all employees of a team including password information
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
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
 *         description: List of employees with password information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employees:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - $ref: '#/components/schemas/Employee'
 *                       - type: object
 *                         properties:
 *                           password:
 *                             type: string
 *                             description: Employee password
 *                 exportDate:
 *                   type: string
 *                   format: date-time
 *                   description: Date when the data was exported
 *             example:
 *               employees:
 *                 - id: 1
 *                   name: "John Doe"
 *                   teamId: 1
 *                   email: "john.doe@example.com"
 *                   position: "Software Engineer"
 *                   password: "1234-5678-9012"
 *               exportDate: "2024-03-20T10:00:00Z"
 *       401:
 *         description: Unauthorized access
 *       404:
 *         description: Team not found
 *       500:
 *         description: Server error
 */
router.get('/:teamId/employees-with-password', (req, res) => {
  const { teamId } = req.params;
  
  // First get the team to access its exportDate
  db.get('SELECT * FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get the team's employees including password
    db.all(`
      SELECT 
        id, 
        name, 
        team_id as teamId, 
        IFNULL(email, '') as email, 
        IFNULL(position, '') as position,
        IFNULL(password, '') as password
      FROM employees 
      WHERE team_id = ?
    `, [teamId], (err, employees) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Use the team's exportDate or current date if not available
      const exportDate = team.exportDate || new Date().toISOString();
      
      res.json({ 
        employees,
        exportDate
      });
    });
  });
});

/**
 * @swagger
 * /api/teams/{teamId}/groups-and-skills:
 *   get:
 *     summary: Get all groups and skills of a team
 *     description: Retrieves all groups and their associated skills for a specific team
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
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
 *         description: List of groups and their skills
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 groups:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/TeamGroup'
 *             example:
 *               groups:
 *                 - id: 1
 *                   name: "Frontend Team"
 *                   skills:
 *                     - id: 1
 *                       name: "React"
 *                       description: "A JavaScript library for building user interfaces"
 *                     - id: 2
 *                       name: "JavaScript"
 *                       description: "A programming language that conforms to the ECMAScript specification"
 *                 - id: 2
 *                   name: "Backend Team"
 *                   skills:
 *                     - id: 3
 *                       name: "Node.js"
 *                       description: "A JavaScript runtime built on Chrome's V8 JavaScript engine"
 *                     - id: 4
 *                       name: "SQL"
 *                       description: "A standard language for storing, manipulating and retrieving data in databases"
 *       401:
 *         description: Unauthorized access
 *       404:
 *         description: Team not found
 *       500:
 *         description: Server error
 */
router.get('/:teamId/groups-and-skills', (req, res) => {
  const { teamId } = req.params;
  
  // First check if team exists
  db.get('SELECT * FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    // Get groups and their skills for the team
    db.all(`
      SELECT 
        CAST(sg.id AS INTEGER) as id,
        sg.name,
        json_group_array(
          CASE WHEN s.id IS NULL THEN NULL ELSE
            json_object(
              'id', CAST(s.id AS INTEGER),
              'name', s.name,
              'description', s.description
            )
          END
        ) as skills
      FROM skill_groups sg
      LEFT JOIN skills s ON sg.id = s.group_id
      LEFT JOIN employee_skills es ON s.id = es.skill_id
      LEFT JOIN employees e ON es.employee_id = e.id
      WHERE e.team_id = ?
      GROUP BY sg.id, sg.name
    `, [teamId], (err, groups) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Handle empty results
      if (!groups || groups.length === 0) {
        return res.json({ groups: [] });
      }
      
      // Parse the skills JSON string for each group and filter out null values
      const formattedGroups = groups.map(group => {
        const parsedSkills = JSON.parse(group.skills || '[]');
        return {
          ...group,
          skills: parsedSkills.filter(skill => skill !== null)
        };
      });
      
      res.json({ groups: formattedGroups });
    });
  });
});

module.exports = router; 