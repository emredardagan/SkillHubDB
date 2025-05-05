const express = require('express');
const router = express.Router();
const { db } = require('../config/db');

/**
 * @swagger
 * tags:
 *   name: Employees
 *   description: Employee related APIs
 */

/**
 * @swagger
 * /api/employees/{employeeId}/skills:
 *   get:
 *     summary: Get all skills of an employee
 *     tags: [Employees]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: employeeId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Employee ID
 *     responses:
 *       200:
 *         description: List of skills
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 skills:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmployeeSkill'
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/:employeeId/skills', (req, res) => {
  const { employeeId } = req.params;
  
  const sql = `
    SELECT 
      s.id as skill_id,
      s.group_id as group_id,
      es.score
    FROM 
      employee_skills es
    JOIN 
      skills s ON es.skill_id = s.id
    WHERE 
      es.employee_id = ?
  `;
  
  db.all(sql, [employeeId], (err, skills) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ skills });
  });
});

module.exports = router; 