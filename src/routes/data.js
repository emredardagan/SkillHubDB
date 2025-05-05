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

module.exports = router; 