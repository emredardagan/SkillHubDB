const express = require('express');
const router = express.Router();
const { pool, query } = require('../config/db');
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
 *     summary: Get employees based on team authorization
 *     description: Returns a list of employees. System Admin team can see all employees from all teams, while regular teams can only see their own team members.
 *     tags: [Employee]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: List of employees (all employees for System Admin, team employees for regular teams)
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
router.get('/all', async (req, res) => {
  try {
    // Check if this is a System Admin request
    const isSystemAdmin = req.team && req.team.name === 'System Admin';
    
    let sql;
    let params = [];
    
    if (isSystemAdmin) {
      // System Admin can see all employees from all teams
      sql = `
        SELECT 
          e.id,
          e.name,
          e.team_id as teamId,
          t.name as teamName,
          COALESCE(e.email, '') as email,
          COALESCE(e.position, '') as position
        FROM 
          employees e
        LEFT JOIN 
          teams t ON e.team_id = t.id
      `;
    } else {
      // Regular teams can only see their own employees
      sql = `
        SELECT 
          e.id,
          e.name,
          e.team_id as teamId,
          t.name as teamName,
          COALESCE(e.email, '') as email,
          COALESCE(e.position, '') as position
        FROM 
          employees e
        LEFT JOIN 
          teams t ON e.team_id = t.id
        WHERE e.team_id = $1
      `;
      params = [req.team.id];
    }
    
    const result = await query(sql, params);
    res.json({ employees: result.rows });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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
router.post('/team', async (req, res) => {
  const { employeeId } = req.body;
  
  if (!employeeId) {
    return res.status(401).json({ error: 'Employee ID is required' });
  }
  
  try {
    const sql = `
      SELECT 
        t.id, 
        t.name, 
        t.description
      FROM teams t
      JOIN employees e ON t.id = e.team_id
      WHERE e.id = $1
    `;
    
    const result = await query(sql, [employeeId]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found or not assigned to any team' });
    }
    
    res.json({ team: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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
router.post('/login', async (req, res) => {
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
    WHERE e.email = $1 AND e.password = $2
  `;
  
  try {
    const result = await query(verifySQL, [email, password]);
    
    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      });
    }
    
    const employee = result.rows[0];
    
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
  } catch (err) {
    return res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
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
router.post('/skills', async (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ 
      success: false,
      error: 'Email and password are required' 
    });
  }
  
  try {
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
      WHERE e.email = $1 AND e.password = $2
    `;
    
    const employeeResult = await query(verifySQL, [email, password]);
    
    if (employeeResult.rows.length === 0) {
      return res.status(401).json({ 
        success: false,
        error: 'Invalid email or password' 
      });
    }
    
    const employee = employeeResult.rows[0];
    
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
    const skillsSQL = `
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
        es.employee_id = $1
    `;
    
    const skillsResult = await query(skillsSQL, [employee.id]);
    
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
      skills: skillsResult.rows || []
    });
  } catch (err) {
    return res.status(500).json({ 
      success: false,
      error: err.message 
    });
  }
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
router.post('/skills-with-scores', async (req, res) => {
  const { employeeId } = req.body;
  
  if (!employeeId) {
    return res.status(400).json({ error: 'Employee ID is required' });
  }
  
  try {
    // Get the skills with scores directly without password verification
    const sql = `
      SELECT 
        s.id,
        s.name,
        s.group_id as groupId,
        sg.name as groupName,
        es.score,
        es.self_score as selfScore
      FROM 
        skills s
      JOIN
        skill_groups sg ON s.group_id = sg.id
      JOIN
        employee_skills es ON s.id = es.skill_id
      WHERE 
        es.employee_id = $1
    `;
    
    const result = await query(sql, [employeeId]);
    
    // Return empty array instead of 404 error
    if (!result.rows || result.rows.length === 0) {
      return res.json({ skills: [] });
    }
    
    res.json({ skills: result.rows });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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
router.post('/', async (req, res) => {
  const { name, teamId, email, position, password } = req.body;
  
  if (!name || !teamId || !email || !position) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  try {
    // Use provided password or null
    const employeePassword = password || null;
    
    const sql = `
      INSERT INTO employees (name, team_id, email, position, password)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id
    `;
    
    const result = await query(sql, [name, teamId, email, position, employeePassword]);
    const newEmployeeId = result.rows[0].id;
    
    const employee = {
      id: newEmployeeId,
      name,
      teamId,
      email,
      position,
      password: employeePassword
    };
    
    res.status(201).json({ employee });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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
router.put('/:id', async (req, res) => {
  const employeeId = req.params.id;
  const { name, teamId, email, position, password } = req.body;
  
  if (!name || !teamId || !email || !position) {
    return res.status(400).json({ error: 'Name, teamId, email, and position are required' });
  }
  
  try {
    // First check if employee exists
    const checkResult = await query('SELECT * FROM employees WHERE id = $1', [employeeId]);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // If password is provided, use it; otherwise, keep the existing password
    const updateSql = password 
      ? `UPDATE employees SET name = $1, team_id = $2, email = $3, position = $4, password = $5 WHERE id = $6`
      : `UPDATE employees SET name = $1, team_id = $2, email = $3, position = $4 WHERE id = $5`;
    
    const params = password 
      ? [name, teamId, email, position, password, employeeId] 
      : [name, teamId, email, position, employeeId];
    
    await query(updateSql, params);
    
    // Return updated employee data
    const updatedResult = await query(
      `SELECT id, name, team_id as teamId, email, position, password FROM employees WHERE id = $1`, 
      [employeeId]
    );
    
    res.json({ employee: updatedResult.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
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
router.post('/update-self-score', async (req, res) => {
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
  
  try {
    const updatedSkills = [];
    
    // Process each skill update sequentially
    for (const skill of skills) {
      try {
        // Check if the employee has this skill
        const employeeSkillResult = await query(
          'SELECT * FROM employee_skills WHERE employee_id = $1 AND skill_id = $2',
          [employeeId, skill.skillId]
        );
        
        if (employeeSkillResult.rows.length === 0) {
          updatedSkills.push({
            skillId: skill.skillId,
            selfScore: skill.selfScore,
            status: 'error',
            message: 'Skill not found for this employee'
          });
          continue;
        }
        
        // Update the self-score
        const updateResult = await query(
          'UPDATE employee_skills SET self_score = $1 WHERE employee_id = $2 AND skill_id = $3',
          [skill.selfScore, employeeId, skill.skillId]
        );
        
        if (updateResult.rowCount === 0) {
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
      } catch (skillErr) {
        updatedSkills.push({
          skillId: skill.skillId,
          selfScore: skill.selfScore,
          status: 'error',
          message: skillErr.message
        });
      }
    }
    
    res.json({
      message: 'Self-scores updated successfully',
      updatedSkills
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router; 