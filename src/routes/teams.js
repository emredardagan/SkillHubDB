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
    db.all('SELECT id, name, description, exportDate FROM teams', (err, teams) => {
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
        IFNULL(position, '') as position,
        password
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

module.exports = router; 