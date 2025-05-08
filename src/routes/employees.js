const express = require('express');
const router = express.Router();
const { db } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Add password column to employees table if it doesn't exist
db.run(`
  ALTER TABLE employees 
  ADD COLUMN password TEXT
`, (err) => {
  if (err && !err.message.includes('duplicate column name')) {
    console.error('Error adding password column:', err);
  }
});

// Update all existing employees with UUID passwords
db.all('SELECT id FROM employees WHERE password IS NULL', [], (err, employees) => {
  if (err) {
    console.error('Error fetching employees:', err);
    return;
  }

  employees.forEach(employee => {
    const password = uuidv4();
    db.run('UPDATE employees SET password = ? WHERE id = ?', [password, employee.id], (err) => {
      if (err) {
        console.error(`Error updating employee ${employee.id}:`, err);
      } else {
        console.log(`Updated password for employee ${employee.id}`);
      }
    });
  });
});

/**
 * @swagger
 * tags:
 *   name: Employee
 *   description: Employee related APIs
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Employee:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Employee ID
 *         name:
 *           type: string
 *           description: Employee name
 *         teamId:
 *           type: integer
 *           description: ID of the team the employee belongs to
 *         teamName:
 *           type: string
 *           description: Name of the team the employee belongs to
 *         email:
 *           type: string
 *           description: Employee email address
 *         position:
 *           type: string
 *           description: Employee position in the company
 *         password:
 *           type: string
 *           description: Unique password key for the employee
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
 * /api/employee/all:
 *   get:
 *     summary: Get all employees regardless of team
 *     description: Returns a list of all employees in the system with their team names
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: List of all employees
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employees:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Employee'
 *             example:
 *               employees:
 *                 - id: 1
 *                   name: "John Doe"
 *                   teamId: 1
 *                   teamName: "Engineering Team"
 *                   email: "john.doe@example.com"
 *                   position: "Software Engineer"
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/all', (req, res) => {
  // Use a more defensive query that works even if some columns are missing
  const sql = `
    SELECT 
      e.id,
      e.name,
      e.team_id as teamId,
      t.name as teamName,
      e.password,
      IFNULL(e.email, '') as email,
      IFNULL(e.position, '') as position
    FROM 
      employees e
    LEFT JOIN 
      teams t ON e.team_id = t.id
  `;
  
  db.all(sql, [], (err, employees) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ employees });
  });
});

/**
 * @swagger
 * /api/employee/team:
 *   post:
 *     summary: Get team information by employee ID
 *     description: Returns the team information for a specific employee based on their ID
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - employeeId
 *             properties:
 *               employeeId:
 *                 type: integer
 *                 description: Employee ID
 *                 example: 1
 *     responses:
 *       200:
 *         description: Team information
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 team:
 *                   $ref: '#/components/schemas/Team'
 *             example:
 *               team:
 *                 id: 1
 *                 name: "Engineering Team"
 *                 description: "Software development team"
 *                 exportDate: "2024-03-20T10:00:00Z"
 *       401:
 *         description: Unauthorized access
 *       404:
 *         description: Employee not found or not assigned to any team
 *       500:
 *         description: Server error
 */
router.post('/team', (req, res) => {
  const { employeeId } = req.body;
  
  if (!employeeId) {
    return res.status(401).json({ error: 'Employee ID is required' });
  }
  
  const sql = `
    SELECT 
      t.id, 
      t.name, 
      t.description, 
      t.exportDate
    FROM teams t
    JOIN employees e ON t.id = e.team_id
    WHERE e.id = ?
  `;
  
  db.get(sql, [employeeId], (err, team) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!team) {
      return res.status(404).json({ error: 'Employee not found or not assigned to any team' });
    }
    
    res.json({ team });
  });
});

/**
 * @swagger
 * /api/employee/skills:
 *   post:
 *     summary: Get all skills of an employee
 *     description: Returns a list of all skills for a specific employee without scores. Requires password verification.
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - employeeId
 *               - password
 *             properties:
 *               employeeId:
 *                 type: integer
 *                 description: Employee ID
 *                 example: 1
 *               password:
 *                 type: string
 *                 description: Employee's password key
 *                 example: "550e8400-e29b-41d4-a716-446655440000"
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
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         description: ID of the skill
 *                       name:
 *                         type: string
 *                         description: Name of the skill
 *                       groupId:
 *                         type: integer
 *                         description: ID of the skill group
 *                       groupName:
 *                         type: string
 *                         description: Name of the skill group
 *             example:
 *               skills:
 *                 - id: 1
 *                   name: "JavaScript"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *                 - id: 2
 *                   name: "Node.js"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *       401:
 *         description: Unauthorized access or invalid password
 *       404:
 *         description: Employee not found
 *       500:
 *         description: Server error
 */
router.post('/skills', (req, res) => {
  const { employeeId, password } = req.body;
  
  if (!employeeId || !password) {
    return res.status(401).json({ error: 'Employee ID and password are required' });
  }
  
  // First verify the password
  db.get('SELECT id FROM employees WHERE id = ? AND password = ?', [employeeId, password], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!employee) {
      return res.status(401).json({ error: 'Invalid password or employee not found' });
    }
    
    // If password is correct, get the skills
    const sql = `
      SELECT DISTINCT
        s.id,
        s.name,
        s.group_id as groupId,
        sg.name as groupName
      FROM 
        skills s
      JOIN
        skill_groups sg ON s.group_id = sg.id
      JOIN
        employee_skills es ON s.id = es.skill_id
      WHERE 
        es.employee_id = ?
    `;
    
    db.all(sql, [employeeId], (err, skills) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (!skills || skills.length === 0) {
        return res.status(404).json({ error: 'Employee has no skills' });
      }
      
      res.json({ skills });
    });
  });
});

/**
 * @swagger
 * /api/employee:
 *   post:
 *     summary: Create a new employee
 *     description: Creates a new employee with a unique password key
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - teamId
 *               - email
 *               - position
 *             properties:
 *               name:
 *                 type: string
 *                 description: Employee name
 *               teamId:
 *                 type: integer
 *                 description: ID of the team
 *               email:
 *                 type: string
 *                 description: Employee email
 *               position:
 *                 type: string
 *                 description: Employee position
 *     responses:
 *       201:
 *         description: Employee created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employee:
 *                   $ref: '#/components/schemas/Employee'
 *       400:
 *         description: Invalid input
 *       500:
 *         description: Server error
 */
router.post('/', (req, res) => {
  const { name, teamId, email, position } = req.body;
  
  if (!name || !teamId || !email || !position) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  const password = uuidv4();
  
  const sql = `
    INSERT INTO employees (name, team_id, email, position, password)
    VALUES (?, ?, ?, ?, ?)
  `;
  
  db.run(sql, [name, teamId, email, position, password], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    const employee = {
      id: this.lastID,
      name,
      teamId,
      email,
      position,
      password
    };
    
    res.status(201).json({ employee });
  });
});

module.exports = router; 