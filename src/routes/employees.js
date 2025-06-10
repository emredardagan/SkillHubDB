const express = require('express');
const router = express.Router();
const { db } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

/**
 * @swagger
 * tags:
 *   - name: Employee
 *     description: Employee related APIs
 *   - name: Employee Auth
 *     description: Employee authentication APIs (no JWT required)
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
 *         BearerAuth: []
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
 *         BearerAuth: []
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
 * /api/employee/login:
 *   post:
 *     summary: Employee login
 *     description: Authenticates employee with email and password, returns employee info and JWT token. This endpoint does not require JWT authentication.
 *     tags: [Employee Auth]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 description: Employee email address
 *                 example: "john.doe@example.com"
 *               password:
 *                 type: string
 *                 description: Employee password
 *                 example: "employee123"
 *     responses:
 *       200:
 *         description: Authentication successful, returns employee info and JWT token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   description: Authentication success status
 *                 message:
 *                   type: string
 *                   description: Success message
 *                 token:
 *                   type: string
 *                   description: JWT authentication token
 *                 employee:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       description: Employee ID
 *                     name:
 *                       type: string
 *                       description: Employee name
 *                     email:
 *                       type: string
 *                       description: Employee email
 *                     position:
 *                       type: string
 *                       description: Employee position
 *                     teamId:
 *                       type: integer
 *                       description: Team ID
 *                     teamName:
 *                       type: string
 *                       description: Team name
 *             example:
 *               success: true
 *               message: "Employee authentication successful"
 *               token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *               employee:
 *                 id: 1
 *                 name: "John Doe"
 *                 email: "john.doe@example.com"
 *                 position: "Software Engineer"
 *                 teamId: 1
 *                 teamName: "Engineering Team"
 *       400:
 *         description: Invalid input - missing email or password
 *       401:
 *         description: Authentication failed - invalid email or password
 *       500:
 *         description: Server error
 */
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ 
      success: false,
      error: 'Email and password are required' 
    });
  }
  
  // Verify the employee's email and password, and get employee details with team info
  const verifySQL = `
    SELECT 
      e.id,
      e.name,
      e.email,
      e.position,
      e.team_id as teamId,
      t.name as teamName
    FROM employees e
    LEFT JOIN teams t ON e.team_id = t.id
    WHERE e.email = ? AND e.password = ?
  `;
  
  db.get(verifySQL, [email, password], (err, employee) => {
    if (err) {
      return res.status(500).json({ 
        success: false,
        error: err.message 
      });
    }
    
    if (!employee) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      });
    }
    
    // Generate JWT token for the employee
    const jwt = require('jsonwebtoken');
    const { JWT_SECRET } = require('../config/config');
    
    const tokenPayload = {
      employeeId: employee.id,
      employeeName: employee.name,
      employeeEmail: employee.email,
      teamId: employee.teamId,
      teamName: employee.teamName
    };
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { 
      expiresIn: '24h' // Token expires in 24 hours
    });
    
    // Return response with employee info and JWT token
    res.json({ 
      success: true,
      message: 'Employee authentication successful',
      token: token,
      employee: {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        position: employee.position || '',
        teamId: employee.teamId,
        teamName: employee.teamName || ''
      }
    });
  });
});

/**
 * @swagger
 * /api/employee/skills:
 *   post:
 *     summary: Employee login and get skills
 *     description: Authenticates employee with email and password, returns skills list and JWT token. This endpoint does not require JWT authentication.
 *     tags: [Employee Auth]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 description: Employee email address
 *                 example: "john.doe@example.com"
 *               password:
 *                 type: string
 *                 description: Employee password
 *                 example: "employee123"
 *     responses:
 *       200:
 *         description: Authentication successful, returns skills and JWT token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   description: Authentication success status
 *                 message:
 *                   type: string
 *                   description: Success message
 *                 token:
 *                   type: string
 *                   description: JWT authentication token
 *                 employee:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       description: Employee ID
 *                     name:
 *                       type: string
 *                       description: Employee name
 *                     email:
 *                       type: string
 *                       description: Employee email
 *                     position:
 *                       type: string
 *                       description: Employee position
 *                     teamId:
 *                       type: integer
 *                       description: Team ID
 *                     teamName:
 *                       type: string
 *                       description: Team name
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
 *                       description:
 *                         type: string
 *                         description: Description of the skill
 *                       groupId:
 *                         type: integer
 *                         description: ID of the skill group
 *                       groupName:
 *                         type: string
 *                         description: Name of the skill group
 *             example:
 *               success: true
 *               message: "Employee authentication successful"
 *               token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *               employee:
 *                 id: 1
 *                 name: "John Doe"
 *                 email: "john.doe@example.com"
 *                 position: "Software Engineer"
 *                 teamId: 1
 *                 teamName: "Engineering Team"
 *               skills:
 *                 - id: 1
 *                   name: "JavaScript"
 *                   description: "A programming language for web development"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *                 - id: 2
 *                   name: "Node.js"
 *                   description: "A JavaScript runtime environment"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *       400:
 *         description: Invalid input - missing email or password
 *       401:
 *         description: Authentication failed - invalid email or password
 *       500:
 *         description: Server error
 */
router.post('/skills', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ 
      success: false,
      error: 'Email and password are required' 
    });
  }
  
  // First verify the employee's email and password, and get employee details with team info
  const verifySQL = `
    SELECT 
      e.id,
      e.name,
      e.email,
      e.position,
      e.team_id as teamId,
      t.name as teamName
    FROM employees e
    LEFT JOIN teams t ON e.team_id = t.id
    WHERE e.email = ? AND e.password = ?
  `;
  
  db.get(verifySQL, [email, password], (err, employee) => {
    if (err) {
      return res.status(500).json({ 
        success: false,
        error: err.message 
      });
    }
    
    if (!employee) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      });
    }
    
    // Generate JWT token for the employee
    const jwt = require('jsonwebtoken');
    const { JWT_SECRET } = require('../config/config');
    
    const tokenPayload = {
      employeeId: employee.id,
      employeeName: employee.name,
      employeeEmail: employee.email,
      teamId: employee.teamId,
      teamName: employee.teamName
    };
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { 
      expiresIn: '24h' // Token expires in 24 hours
    });
    
    // If authentication successful, get the skills
    const sql = `
      SELECT DISTINCT
        s.id,
        s.name,
        s.description,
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
    
    db.all(sql, [employee.id], (err, skills) => {
      if (err) {
        return res.status(500).json({ 
          success: false,
          error: err.message 
        });
      }
      
      // Return response with employee info, skills, and JWT token
      res.json({ 
        success: true,
        message: 'Employee authentication successful',
        token: token,
        employee: {
          id: employee.id,
          name: employee.name,
          email: employee.email,
          position: employee.position || '',
          teamId: employee.teamId,
          teamName: employee.teamName || ''
        },
        skills: skills || []
      });
    });
  });
});

/**
 * @swagger
 * /api/employee/skills-with-scores:
 *   post:
 *     summary: Get all skills of an employee with scores
 *     description: Returns a list of all skills for a specific employee including both manager-assigned scores and self-scores.
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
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
 *         description: List of skills with scores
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
 *                       score:
 *                         type: number
 *                         description: Manager-assigned score
 *                       selfScore:
 *                         type: number
 *                         description: Self-assessment score
 *             example:
 *               skills:
 *                 - id: 1
 *                   name: "JavaScript"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *                   score: 4
 *                   selfScore: 3
 *                 - id: 2
 *                   name: "Node.js"
 *                   groupId: 1
 *                   groupName: "Programming Languages"
 *                   score: 5
 *                   selfScore: 4
 *       400:
 *         description: Invalid input
 *       404:
 *         description: Employee not found
 *       500:
 *         description: Server error
 */
router.post('/skills-with-scores', (req, res) => {
  const { employeeId } = req.body;
  
  if (!employeeId) {
    return res.status(400).json({ error: 'Employee ID is required' });
  }
  
  // Get the skills with scores directly without password verification
  const sql = `
    SELECT 
      s.id,
      s.name,
      s.group_id as groupId,
      sg.name as groupName,
      es.score,
      es.selfScore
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
    
    // Return empty array instead of 404 error
    if (!skills || skills.length === 0) {
      return res.json({ skills: [] });
    }
    
    res.json({ skills });
  });
});

/**
 * @swagger
 * /api/employee:
 *   post:
 *     summary: Create a new employee
 *     description: Creates a new employee with optional password
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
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
 *               password:
 *                 type: string
 *                 description: Employee password (optional)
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
  const { name, teamId, email, position, password } = req.body;
  
  if (!name || !teamId || !email || !position) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  // Use provided password or null
  const employeePassword = password || null;
  
  const sql = `
    INSERT INTO employees (name, team_id, email, position, password)
    VALUES (?, ?, ?, ?, ?)
  `;
  
  db.run(sql, [name, teamId, email, position, employeePassword], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    const employee = {
      id: this.lastID,
      name,
      teamId,
      email,
      position,
      password: employeePassword
    };
    
    res.status(201).json({ employee });
  });
});

/**
 * @swagger
 * /api/employee/{id}:
 *   put:
 *     summary: Update an employee
 *     description: Updates an employee's information without changing their password
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: integer
 *         required: true
 *         description: Employee ID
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
 *               password:
 *                 type: string
 *                 description: Employee password (optional)
 *     responses:
 *       200:
 *         description: Employee updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employee:
 *                   $ref: '#/components/schemas/Employee'
 *       400:
 *         description: Invalid input
 *       404:
 *         description: Employee not found
 *       500:
 *         description: Server error
 */
router.put('/:id', (req, res) => {
  const employeeId = req.params.id;
  const { name, teamId, email, position, password } = req.body;
  
  if (!name || !teamId || !email || !position) {
    return res.status(400).json({ error: 'Name, teamId, email, and position are required' });
  }
  
  // First check if employee exists
  db.get('SELECT * FROM employees WHERE id = ?', [employeeId], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // If password is provided, use it; otherwise, keep the existing password
    const updateSql = `
      UPDATE employees 
      SET name = ?, team_id = ?, email = ?, position = ?
      ${password ? ', password = ?' : ''}
      WHERE id = ?
    `;
    
    const params = password 
      ? [name, teamId, email, position, password, employeeId] 
      : [name, teamId, email, position, employeeId];
    
    db.run(updateSql, params, function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      // Return updated employee data
      db.get(
        `SELECT 
          id, name, team_id as teamId, email, position, password 
         FROM employees 
         WHERE id = ?`, 
        [employeeId], 
        (err, updatedEmployee) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          
          res.json({ employee: updatedEmployee });
        }
      );
    });
  });
});

/**
 * @swagger
 * /api/employee/update-self-score:
 *   post:
 *     summary: Update employee self-scores for multiple skills
 *     description: Allows employees to update their self-assessment scores for multiple skills in a single request
 *     tags: [Employee]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - employeeId
 *               - skills
 *             properties:
 *               employeeId:
 *                 type: integer
 *                 description: Employee ID
 *                 example: 1
 *               skills:
 *                 type: array
 *                 description: Array of skills with their self-scores
 *                 items:
 *                   type: object
 *                   required:
 *                     - skillId
 *                     - selfScore
 *                   properties:
 *                     skillId:
 *                       type: integer
 *                       description: Skill ID to update
 *                     selfScore:
 *                       type: integer
 *                       description: New self-assessment score
 *                 example:
 *                   - skillId: 1
 *                     selfScore: 4
 *                   - skillId: 2
 *                     selfScore: 5
 *     responses:
 *       200:
 *         description: Self-scores updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Self-scores updated successfully"
 *                 updatedSkills:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       skillId:
 *                         type: integer
 *                       selfScore:
 *                         type: integer
 *                       status:
 *                         type: string
 *                         description: Status of the update operation
 *             example:
 *               message: "Self-scores updated successfully"
 *               updatedSkills:
 *                 - skillId: 1
 *                   selfScore: 4
 *                   status: "success"
 *                 - skillId: 2
 *                   selfScore: 5
 *                   status: "success"
 *       400:
 *         description: Invalid input
 *       404:
 *         description: Employee not found
 *       500:
 *         description: Server error
 */
router.post('/update-self-score', (req, res) => {
  const { employeeId, skills } = req.body;
  
  // Validate required fields
  if (!employeeId || !skills || !Array.isArray(skills) || skills.length === 0) {
    return res.status(400).json({ error: 'Employee ID and non-empty skills array are required' });
  }
  
  // Validate each skill entry
  for (const skill of skills) {
    if (!skill.skillId || skill.selfScore === undefined) {
      return res.status(400).json({ error: 'Each skill must have skillId and selfScore' });
    }
    
    // Ensure selfScore is an integer
    if (!Number.isInteger(Number(skill.selfScore))) {
      return res.status(400).json({ error: `Self-score must be an integer for skill ID ${skill.skillId}` });
    }
  }
  
  // Process each skill update
  const updatedSkills = [];
  let completedUpdates = 0;
  
  skills.forEach(skill => {
    // Check if the employee has this skill
    db.get(
      'SELECT * FROM employee_skills WHERE employee_id = ? AND skill_id = ?',
      [employeeId, skill.skillId],
      (err, employeeSkill) => {
        if (err) {
          updatedSkills.push({
            skillId: skill.skillId,
            selfScore: skill.selfScore,
            status: 'error',
            message: err.message
          });
          checkCompletion();
          return;
        }
        
        if (!employeeSkill) {
          updatedSkills.push({
            skillId: skill.skillId,
            selfScore: skill.selfScore,
            status: 'error',
            message: 'Skill not found for this employee'
          });
          checkCompletion();
          return;
        }
        
        // Update the self-score
        db.run(
          'UPDATE employee_skills SET selfScore = ? WHERE employee_id = ? AND skill_id = ?',
          [skill.selfScore, employeeId, skill.skillId],
          function(err) {
            if (err) {
              updatedSkills.push({
                skillId: skill.skillId,
                selfScore: skill.selfScore,
                status: 'error',
                message: err.message
              });
            } else if (this.changes === 0) {
              updatedSkills.push({
                skillId: skill.skillId,
                selfScore: skill.selfScore,
                status: 'error',
                message: 'Failed to update self-score'
              });
            } else {
              updatedSkills.push({
                skillId: skill.skillId,
                selfScore: skill.selfScore,
                status: 'success'
              });
            }
            
            checkCompletion();
          }
        );
      }
    );
  });
  
  // Helper function to check if all updates are completed
  function checkCompletion() {
    completedUpdates++;
    
    if (completedUpdates === skills.length) {
      // All updates are completed, send response
      res.json({
        message: 'Self-scores updated successfully',
        updatedSkills
      });
    }
  }
});

module.exports = router; 