const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = process.env.PORT || 4005;
const HOST = '0.0.0.0'; // Listen to all network interfaces

// Fixed API key (UUID)
const API_KEY = process.env.API_KEY || '38f48b70-9005-4718-b865-aeb5b94d7457';

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SkillHubDB API',
      version: '1.0.0',
      description: 'SkillHubDB API Documentation - Central SQLite database for Growth Skill Pro and Skill Spark',
      contact: {
        name: 'API Support',
        url: 'https://github.com/emredardagan/SkillHubDB',
      },
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: 'Local Development Server (localhost)'
      },
      {
        url: `/`,
        description: 'Relative Path (Use Browser URL)'
      }
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
        },
      },
    },
    security: [
      {
        ApiKeyAuth: [],
      },
    ],
  },
  apis: ['./server.js'], // Files containing API routes
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Middleware
// CORS Cache Control
app.use((req, res, next) => {
  // Allow all domains
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, x-api-key, Authorization');
  
  // Disable browser cache
  res.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.header('Pragma', 'no-cache');
  res.header('Expires', '0');
  
  // Respond quickly for OPTIONS requests
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  
  next();
});

app.use(cors({
  origin: '*', // Allow all sources
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization', 'Origin', 'Accept', 'X-Requested-With'],
  credentials: false,
  preflightContinue: false,
  optionsSuccessStatus: 204,
  maxAge: 86400 // CORS cache duration (24 hours)
}));
app.use(express.json());

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none } .swagger-ui .info .title { display: flex; flex-direction: column; } .swagger-ui .info .title:after { content: "Note: Don\'t forget to add API Key."; font-size: 14px; font-weight: normal; background: #f0f8ff; padding: 10px; margin: 10px 0; border-radius: 5px; border: 1px solid #add8e6; }',
  customSiteTitle: "SkillHubDB API Documentation",
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    docExpansion: "list",
    filter: true,
    withCredentials: false, // Use credentials for CORS
    defaultModelsExpandDepth: 1, // Default expansion depth for models
    defaultModelExpandDepth: 1,  // Default expansion depth for model schema
    showExtensions: true,        // Show Swagger extensions
    showCommonExtensions: true   // Show common extensions
  }
}));

// Home page - Redirect to Swagger
app.get('/', (req, res) => {
  res.redirect('/api-docs');
});

// API key middleware - Check for all API requests
app.use('/api', (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey || apiKey !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API key' });
  }
  
  next();
});

// Database setup
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    
    // Create all tables
    createTables(db);
  }
});

  // Create new database schema
function createTables(db) {
  // Teams table
  db.run(`CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  )`, (err) => {
    if (err) {
      console.error('Error creating teams table:', err.message);
    } else {
      console.log('teams table ready');
    }
  });

  // Employees table
  db.run(`CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    team_id INTEGER,
    FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating employees table:', err.message);
    } else {
      console.log('employees table ready');
    }
  });

  // Skill groups table
  db.run(`CREATE TABLE IF NOT EXISTS skill_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    has_average BOOLEAN NOT NULL DEFAULT 0
  )`, (err) => {
    if (err) {
      console.error('Error creating skill_groups table:', err.message);
    } else {
      console.log('skill_groups table ready');
    }
  });

  // Skills table
  db.run(`CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    group_id INTEGER,
    FOREIGN KEY (group_id) REFERENCES skill_groups (id) ON DELETE SET NULL
  )`, (err) => {
    if (err) {
      console.error('Error creating skills table:', err.message);
    } else {
      console.log('skills table ready');
    }
  });

  // Employee skills table (relationship table)
  db.run(`CREATE TABLE IF NOT EXISTS employee_skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    skill_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    FOREIGN KEY (employee_id) REFERENCES employees (id) ON DELETE CASCADE,
    FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE,
    UNIQUE(employee_id, skill_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating employee_skills table:', err.message);
    } else {
      console.log('employee_skills table ready');
    }
  });
}

// API Endpoints

/**
 * @swagger
 * components:
 *   schemas:
 *     Team:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Team ID
 *         name:
 *           type: string
 *           description: Team Name
 *       example:
 *         id: 1
 *         name: Tardis
 *     Employee:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Employee ID
 *         name:
 *           type: string
 *           description: Employee Name
 *         team_id:
 *           type: integer
 *           description: Team ID
 *       example:
 *         id: 1
 *         name: Ahmet Yılmaz
 *         team_id: 1
 *     SkillGroup:
 *       type: object
 *       required:
 *         - name
 *         - shortName
 *       properties:
 *         id:
 *           type: integer
 *           description: Group ID
 *         name:
 *           type: string
 *           description: Group Name
 *         short_name:
 *           type: string
 *           description: Group Short Name
 *         has_average:
 *           type: boolean
 *           description: Group Average Calculated?
 *       example:
 *         id: 1
 *         name: Programming Languages
 *         short_name: Lang
 *         has_average: true
 *     Skill:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Skill ID
 *         name:
 *           type: string
 *           description: Skill Name
 *         group_id:
 *           type: integer
 *           description: Group ID
 *       example:
 *         id: 1
 *         name: JavaScript
 *         group_id: 1
 *     EmployeeSkill:
 *       type: object
 *       properties:
 *         skill_name:
 *           type: string
 *           description: Skill Name
 *         group_name:
 *           type: string
 *           description: Group Name
 *         score:
 *           type: integer
 *           description: Skill Score (1-5)
 *       example:
 *         skill_name: JavaScript
 *         group_name: Programming Languages
 *         score: 4
 *     ImportData:
 *       type: object
 *       required:
 *         - teamName
 *         - employees
 *         - groups
 *       properties:
 *         teamName:
 *           type: string
 *           description: Team Name
 *         employees:
 *           type: array
 *           description: Employees List
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     skill:
 *                       type: string
 *                     score:
 *                       type: integer
 *                     group:
 *                       type: string
 *         groups:
 *           type: array
 *           description: Skill Groups
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               shortName:
 *                 type: string
 *               hasAverage:
 *                 type: boolean
 */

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
app.get('/api/teams', (req, res) => {
  // First try to import teams from data.json if table is empty
  db.get('SELECT COUNT(*) as count FROM teams', (err, result) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    // If the teams table is empty, import teams from data.json
    if (result.count === 0) {
      try {
        const fs = require('fs');
        const dataJson = JSON.parse(fs.readFileSync('data.json', 'utf8'));
        
        // Start transaction
        db.serialize(() => {
          db.run('BEGIN TRANSACTION');
          
          const promises = dataJson.map(item => {
            return new Promise((resolve, reject) => {
              db.run('INSERT OR IGNORE INTO teams (name) VALUES (?)', [item.teamName], function(err) {
                if (err) {
                  reject(err);
                } else {
                  resolve();
                }
              });
            });
          });
          
          Promise.all(promises)
            .then(() => {
              db.run('COMMIT', err => {
                if (err) {
                  console.error('Error committing transaction:', err.message);
                  db.run('ROLLBACK');
                }
                
                // Now query all teams
                db.all('SELECT * FROM teams', (err, teams) => {
                  if (err) {
                    return res.status(500).json({ error: err.message });
                  }
                  res.json({ teams });
                });
              });
            })
            .catch(err => {
              console.error('Error importing teams:', err.message);
              db.run('ROLLBACK');
              
              // Just return existing teams
              db.all('SELECT * FROM teams', (err, teams) => {
                if (err) {
                  return res.status(500).json({ error: err.message });
                }
                res.json({ teams });
              });
            });
        });
      } catch (err) {
        console.error('Error reading data.json:', err.message);
        // Continue with original query
        db.all('SELECT * FROM teams', (err, teams) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json({ teams });
        });
      }
    } else {
      // Teams exist, just query them
      db.all('SELECT * FROM teams', (err, teams) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ teams });
      });
    }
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
app.get('/api/teams/:teamId/employees', (req, res) => {
  const { teamId } = req.params;
  
  db.all('SELECT * FROM employees WHERE team_id = ?', [teamId], (err, employees) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ employees });
  });
});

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
app.get('/api/employees/:employeeId/skills', (req, res) => {
  const { employeeId } = req.params;
  
  const sql = `
    SELECT 
      s.name as skill_name,
      sg.name as group_name,
      es.score
    FROM 
      employee_skills es
    JOIN 
      skills s ON es.skill_id = s.id
    JOIN 
      skill_groups sg ON s.group_id = sg.id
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

/**
 * @swagger
 * tags:
 *   name: Data
 *   description: Data import APIs
 */

/**
 * @swagger
 * /api/import-data:
 *   post:
 *     summary: Import JSON data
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
 *         description: Data imported successfully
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
 *       400:
 *         description: Invalid data format
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
app.post('/api/import-data', (req, res) => {
  const data = req.body;
  
  if (!data || !data.teamName || !data.employees || !data.groups) {
    return res.status(400).json({ error: 'Invalid data format' });
  }

  // Process data and insert into database
  importData(data)
    .then(() => {
      res.json({ 
        message: 'Data imported successfully',
        teamName: data.teamName,
        employeeCount: data.employees.length,
        groupCount: data.groups.length
      });
    })
    .catch(err => {
      res.status(500).json({ error: err.message });
    });
});

/**
 * @swagger
 * /api/import-teams-from-json:
 *   post:
 *     summary: Import all teams from data.json file
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Teams imported successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 count:
 *                   type: integer
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
app.post('/api/import-teams-from-json', (req, res) => {
  try {
    const fs = require('fs');
    const dataJson = JSON.parse(fs.readFileSync('data.json', 'utf8'));
    
    // Start transaction
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      let importedCount = 0;
      const promises = dataJson.map(item => {
        return new Promise((resolve, reject) => {
          db.run('INSERT OR IGNORE INTO teams (name) VALUES (?)', [item.teamName], function(err) {
            if (err) {
              reject(err);
            } else {
              if (this.changes > 0) {
                importedCount++;
              }
              resolve();
            }
          });
        });
      });
      
      Promise.all(promises)
        .then(() => {
          db.run('COMMIT', err => {
            if (err) {
              throw err;
            }
            res.json({ 
              message: 'Teams imported successfully from data.json', 
              count: importedCount 
            });
          });
        })
        .catch(err => {
          db.run('ROLLBACK');
          throw err;
        });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/reset-database:
 *   post:
 *     summary: Reset the database and reimport teams from data.json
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
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
app.post('/api/reset-database', (req, res) => {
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
                const fs = require('fs');
                const dataJson = JSON.parse(fs.readFileSync('data.json', 'utf8'));
                
                let teamsImported = 0;
                const promises = dataJson.map(item => {
                  return new Promise((resolve, reject) => {
                    db.run('INSERT INTO teams (name) VALUES (?)', [item.teamName], function(err) {
                      if (err) {
                        reject(err);
                      } else {
                        teamsImported++;
                        resolve();
                      }
                    });
                  });
                });
                
                Promise.all(promises)
                  .then(() => {
                    db.run('COMMIT', err => {
                      if (err) throw err;
                      
                      res.json({ 
                        message: 'Database reset successfully and teams imported', 
                        teamsImported 
                      });
                    });
                  })
                  .catch(err => {
                    db.run('ROLLBACK');
                    throw err;
                  });
              });
            });
          });
        });
      });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Data import function
async function importData(data) {
  return new Promise((resolve, reject) => {
    // Start transaction
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        // 1. Add team
        db.run('INSERT OR IGNORE INTO teams (name) VALUES (?)', [data.teamName], function(err) {
          if (err) {
            throw err;
          }

          const teamId = this.lastID;

          // 2. Add groups
          const groupPromises = data.groups.map(group => {
            return new Promise((resolveGroup, rejectGroup) => {
              db.run(
                'INSERT OR IGNORE INTO skill_groups (name, short_name, has_average) VALUES (?, ?, ?)',
                [group.name, group.shortName, group.hasAverage ? 1 : 0],
                function(err) {
                  if (err) {
                    rejectGroup(err);
                    return;
                  }
                  resolveGroup({ 
                    id: this.lastID,
                    name: group.name 
                  });
                }
              );
            });
          });

          Promise.all(groupPromises)
            .then(groups => {
              // Group name -> group ID mapping
              const groupMap = groups.reduce((map, group) => {
                map[group.name] = group.id;
                return map;
              }, {});

              // 3. Add employees and skills
              const employeePromises = data.employees.map(employee => {
                return new Promise((resolveEmployee, rejectEmployee) => {
                  // Add employee
                  db.run(
                    'INSERT INTO employees (name, team_id) VALUES (?, ?)',
                    [employee.name, teamId],
                    function(err) {
                      if (err) {
                        rejectEmployee(err);
                        return;
                      }

                      const employeeId = this.lastID;

                      // All promises for skills
                      const skillPromises = employee.skills.map(skillData => {
                        return new Promise((resolveSkill, rejectSkill) => {
                          // Find skill group
                          const groupId = groupMap[skillData.group];
                          
                          if (!groupId) {
                            resolveSkill(); // Group not found, skip
                            return;
                          }

                          // Add skill or find existing one
                          db.get(
                            'SELECT id FROM skills WHERE name = ? AND group_id = ?',
                            [skillData.skill, groupId],
                            (err, skill) => {
                              if (err) {
                                rejectSkill(err);
                                return;
                              }

                              if (skill) {
                                // Skill already exists, add score
                                addEmployeeSkill(employeeId, skill.id, skillData.score)
                                  .then(resolveSkill)
                                  .catch(rejectSkill);
                              } else {
                                // Add new skill
                                db.run(
                                  'INSERT INTO skills (name, group_id) VALUES (?, ?)',
                                  [skillData.skill, groupId],
                                  function(err) {
                                    if (err) {
                                      rejectSkill(err);
                                      return;
                                    }

                                    const skillId = this.lastID;
                                    
                                    // Add employee-skill relationship
                                    addEmployeeSkill(employeeId, skillId, skillData.score)
                                      .then(resolveSkill)
                                      .catch(rejectSkill);
                                  }
                                );
                              }
                            }
                          );
                        });
                      });

                      Promise.all(skillPromises)
                        .then(() => resolveEmployee())
                        .catch(rejectEmployee);
                    }
                  );
                });
              });

              Promise.all(employeePromises)
                .then(() => {
                  db.run('COMMIT', err => {
                    if (err) {
                      reject(err);
                    } else {
                      resolve();
                    }
                  });
                })
                .catch(err => {
                  db.run('ROLLBACK');
                  reject(err);
                });
            })
            .catch(err => {
              db.run('ROLLBACK');
              reject(err);
            });
        });
      } catch (err) {
        db.run('ROLLBACK');
        reject(err);
      }
    });
  });
}

// Employee skill add helper function
function addEmployeeSkill(employeeId, skillId, score) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score) VALUES (?, ?, ?)',
      [employeeId, skillId, score],
      err => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

// Process shutdown events
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  closeServer();
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  closeServer();
});

// Close server cleanly
function closeServer() {
  db.close(err => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed');
    }
    
    // Close server
    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  });
}

// Start the server
const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`API Key: ${API_KEY}`);
  console.log(`API Documentation (local): http://localhost:${PORT}/api-docs`);
  console.log(`API Documentation (network): http://<server-ip>:${PORT}/api-docs`);
}); 