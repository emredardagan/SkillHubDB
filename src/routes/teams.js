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
    db.all('SELECT * FROM teams', (err, teams) => {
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
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/:teamId/employees', (req, res) => {
  const { teamId } = req.params;
  
  db.all('SELECT * FROM employees WHERE team_id = ?', [teamId], (err, employees) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ employees });
  });
});

module.exports = router; 