const express = require('express');
const router = express.Router();
const { db } = require('../config/db');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');

/**
 * @swagger
 * tags:
 *   - name: Teams
 *     description: Teams related APIs
 *   - name: Team Auth
 *     description: Team authentication APIs (no JWT required)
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
      WHERE sg.id IN (
        SELECT DISTINCT s2.group_id 
        FROM skills s2
        JOIN employee_skills es2 ON s2.id = es2.skill_id
        JOIN employees e2 ON es2.employee_id = e2.id
        WHERE e2.team_id = ?
      )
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

/**
 * @swagger
 * /api/teams/register:
 *   post:
 *     summary: Team registration service
 *     description: Registers a new team with team name and password
 *     tags: [Team Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - teamName
 *               - password
 *             properties:
 *               teamName:
 *                 type: string
 *                 description: Team name (must be unique)
 *                 example: "Engineering Team"
 *               password:
 *                 type: string
 *                 description: Team password
 *                 example: "team123"
 *               description:
 *                 type: string
 *                 description: Team description (optional)
 *                 example: "Software development team"
 *           example:
 *             teamName: "Engineering Team"
 *             password: "team123"
 *             description: "Software development team"
 *     responses:
 *       201:
 *         description: Team registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   description: Registration success status
 *                 message:
 *                   type: string
 *                   description: Success message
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
 *                       description: Registration date
 *             example:
 *               success: true
 *               message: "Team registered successfully"
 *               team:
 *                 id: 2
 *                 name: "Engineering Team"
 *                 description: "Software development team"
 *                 exportDate: "2024-12-31T10:00:00Z"
 *       400:
 *         description: Bad request - missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team name and password are required"
 *       409:
 *         description: Conflict - team already exists
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team with this name already exists"
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Internal server error"
 */
router.post('/register', (req, res) => {
  const { teamName, password, description } = req.body;
  
  // Validate required fields
  if (!teamName || !password) {
    return res.status(400).json({ 
      success: false, 
      error: 'Team name and password are required' 
    });
  }
  
  // Validate team name length and format
  if (teamName.trim().length < 2) {
    return res.status(400).json({ 
      success: false, 
      error: 'Team name must be at least 2 characters long' 
    });
  }
  
  // Validate password length
  if (password.length < 3) {
    return res.status(400).json({ 
      success: false, 
      error: 'Password must be at least 3 characters long' 
    });
  }
  
  // Check if team with this name already exists
  db.get('SELECT id, name FROM teams WHERE name = ?', [teamName.trim()], (err, existingTeam) => {
    if (err) {
      return res.status(500).json({ 
        success: false, 
        error: 'Internal server error' 
      });
    }
    
    // If team already exists, return conflict error
    if (existingTeam) {
      return res.status(409).json({ 
        success: false, 
        error: 'Team with this name already exists' 
      });
    }
    
    // Create new team
    const exportDate = new Date().toISOString();
    const teamDescription = description ? description.trim() : null;
    
    db.run(
      'INSERT INTO teams (name, description, password, exportDate) VALUES (?, ?, ?, ?)', 
      [teamName.trim(), teamDescription, password, exportDate], 
      function(err) {
        if (err) {
          return res.status(500).json({ 
            success: false, 
            error: 'Internal server error' 
          });
        }
        
        // Registration successful
        res.status(201).json({
          success: true,
          message: 'Team registered successfully',
          team: {
            id: this.lastID,
            name: teamName.trim(),
            description: teamDescription || '',
            exportDate: exportDate
          }
        });
      }
    );
  });
});

/**
 * @swagger
 * /api/teams/login:
 *   post:
 *     summary: Team login service
 *     description: Authenticates a team using team ID and password
 *     tags: [Team Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - teamId
 *               - password
 *             properties:
 *               teamId:
 *                 type: integer
 *                 description: Team ID
 *                 example: 1
 *               password:
 *                 type: string
 *                 description: Team password
 *                 example: "team123"
 *           example:
 *             teamId: 1
 *             password: "team123"
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   description: Login success status
 *                 message:
 *                   type: string
 *                   description: Success message
 *                 token:
 *                   type: string
 *                   description: JWT authentication token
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
 *             example:
 *               success: true
 *               message: "Login successful"
 *               token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *               team:
 *                 id: 1
 *                 name: "Engineering Team"
 *                 description: "Software development team"
 *       400:
 *         description: Bad request - missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team ID and password are required"
 *       401:
 *         description: Unauthorized - invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Invalid team ID or password"
 *       404:
 *         description: Team not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team not found"
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Internal server error"
 */
router.post('/login', (req, res) => {
  const { teamId, password } = req.body;
  
  // Validate required fields
  if (!teamId || !password) {
    return res.status(400).json({ 
      success: false, 
      error: 'Team ID and password are required' 
    });
  }
  
  // Query the database to find the team with the given ID
  db.get('SELECT id, name, description, password FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ 
        success: false, 
        error: 'Internal server error' 
      });
    }
    
    // Check if team exists
    if (!team) {
      return res.status(404).json({ 
        success: false, 
        error: 'Team not found' 
      });
    }
    
    // Check if team has a password set
    if (!team.password) {
      return res.status(401).json({ 
        success: false, 
        error: 'Team password not set' 
      });
    }
    
    // Verify password
    if (team.password !== password) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid team ID or password' 
      });
    }
    
    // Generate JWT token
    const tokenPayload = {
      teamId: team.id,
      teamName: team.name
    };
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { 
      expiresIn: '24h' // Token expires in 24 hours
    });
    
    // Login successful
    res.status(200).json({
      success: true,
      message: 'Login successful',
      token: token,
      team: {
        id: team.id,
        name: team.name,
        description: team.description || ''
      }
    });
  });
});

/**
 * @swagger
 * /api/teams/{teamId}:
 *   delete:
 *     summary: Delete a team
 *     description: Deletes a team and all associated data. System Admin team cannot be deleted.
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Team ID to delete
 *         example: 2
 *     responses:
 *       200:
 *         description: Team deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   description: Deletion success status
 *                 message:
 *                   type: string
 *                   description: Success message
 *             example:
 *               success: true
 *               message: "Team deleted successfully"
 *       400:
 *         description: Bad request - missing team ID
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team ID is required"
 *       403:
 *         description: Forbidden - System Admin team cannot be deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "System Admin team cannot be deleted"
 *       404:
 *         description: Team not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Team not found"
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 error:
 *                   type: string
 *             example:
 *               success: false
 *               error: "Internal server error"
 */
router.delete('/:teamId', (req, res) => {
  const { teamId } = req.params;
  
  // Validate team ID
  if (!teamId) {
    return res.status(400).json({ 
      success: false, 
      error: 'Team ID is required' 
    });
  }
  
  // First check if team exists and get team info
  db.get('SELECT id, name FROM teams WHERE id = ?', [teamId], (err, team) => {
    if (err) {
      return res.status(500).json({ 
        success: false, 
        error: 'Internal server error' 
      });
    }
    
    // Check if team exists
    if (!team) {
      return res.status(404).json({ 
        success: false, 
        error: 'Team not found' 
      });
    }
    
    // Prevent deletion of System Admin team
    if (team.name === 'System Admin') {
      return res.status(403).json({ 
        success: false, 
        error: 'System Admin team cannot be deleted' 
      });
    }
    
    // Start transaction to delete team and all associated data
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // Delete employee skills first (due to foreign key constraints)
      db.run(`
        DELETE FROM employee_skills 
        WHERE employee_id IN (
          SELECT id FROM employees WHERE team_id = ?
        )
      `, [teamId], err => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ 
            success: false, 
            error: 'Failed to delete employee skills' 
          });
        }
        
        // Delete employees
        db.run('DELETE FROM employees WHERE team_id = ?', [teamId], err => {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ 
              success: false, 
              error: 'Failed to delete employees' 
            });
          }
          
          // Finally delete the team
          db.run('DELETE FROM teams WHERE id = ?', [teamId], err => {
            if (err) {
              db.run('ROLLBACK');
              return res.status(500).json({ 
                success: false, 
                error: 'Failed to delete team' 
              });
            }
            
            // Commit transaction
            db.run('COMMIT', err => {
              if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ 
                  success: false, 
                  error: 'Failed to commit transaction' 
                });
              }
              
              // Success
              res.status(200).json({
                success: true,
                message: 'Team deleted successfully'
              });
            });
          });
        });
      });
    });
  });
});

module.exports = router; 