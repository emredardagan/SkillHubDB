const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { API_KEY } = require('./config');

// Define DB path
const DB_PATH = path.join(__dirname, '../../database.db');

// Create or open the database
const db = new sqlite3.Database(DB_PATH);

// Default admin team configuration
const DEFAULT_ADMIN_TEAM = {
  name: 'System Admin',
  description: 'Default system administrator team - Cannot be deleted',
  password: 'SkillHub2024!Admin#Secure$Pass' // Secure default password
};

// Function to create default admin team
function createDefaultAdminTeam() {
  return new Promise((resolve, reject) => {
    // Check if admin team already exists
    db.get('SELECT id FROM teams WHERE name = ?', [DEFAULT_ADMIN_TEAM.name], (err, existingTeam) => {
      if (err) {
        console.error('Error checking for existing admin team:', err.message);
        reject(err);
        return;
      }
      
      // If admin team doesn't exist, create it
      if (!existingTeam) {
        const exportDate = new Date().toISOString();
        
        db.run(
          'INSERT INTO teams (name, description, password, exportDate) VALUES (?, ?, ?, ?)',
          [DEFAULT_ADMIN_TEAM.name, DEFAULT_ADMIN_TEAM.description, DEFAULT_ADMIN_TEAM.password, exportDate],
          function(err) {
            if (err) {
              console.error('Error creating default admin team:', err.message);
              reject(err);
              return;
            }
            
            console.log(`✅ Default admin team created successfully with ID: ${this.lastID}`);
            console.log(`📋 Admin Team Name: ${DEFAULT_ADMIN_TEAM.name}`);
            console.log(`🔐 Admin Team Password: ${DEFAULT_ADMIN_TEAM.password}`);
            console.log('⚠️  IMPORTANT: This admin team cannot be deleted through normal operations');
            resolve(this.lastID);
          }
        );
      } else {
        console.log('✅ Default admin team already exists');
        resolve(existingTeam.id);
      }
    });
  });
}

// Initialize tables
db.serialize(() => {
  // Schema has snake_case column names in the database but we'll map to camelCase in responses

  // Create tables if they don't exist
  db.run(`
    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      exportDate TEXT,
      password TEXT
    )
  `, err => {
    if (err) {
      console.error('Error creating teams table:', err.message);
    } else {
      console.log('teams table ready');
      // Create default admin team after teams table is ready
      createDefaultAdminTeam().catch(err => {
        console.error('Failed to create default admin team:', err.message);
      });
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      team_id INTEGER,
      email TEXT,
      position TEXT,
      password TEXT,
      FOREIGN KEY (team_id) REFERENCES teams(id)
    )
  `, err => {
    if (err) {
      console.error('Error creating employees table:', err.message);
    } else {
      console.log('employees table ready');
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS skill_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      short_name TEXT,
      has_average INTEGER DEFAULT 0
    )
  `, err => {
    if (err) {
      console.error('Error creating skill_groups table:', err.message);
    } else {
      console.log('skill_groups table ready');
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      group_id INTEGER,
      FOREIGN KEY (group_id) REFERENCES skill_groups (id) ON DELETE SET NULL
    )
  `, err => {
    if (err) {
      console.error('Error creating skills table:', err.message);
    } else {
      console.log('skills table ready');
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS employee_skills (
      employee_id INTEGER,
      skill_id INTEGER,
      score REAL,
      selfScore REAL,
      explanation TEXT,
      PRIMARY KEY (employee_id, skill_id),
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (skill_id) REFERENCES skills(id)
    )
  `, err => {
    if (err) {
      console.error('Error creating employee_skills table:', err.message);
    } else {
      console.log('employee_skills table ready');
    }
  });
});

// Connect to the database
const dbConnect = () => {
  console.log('Connected to the SQLite database.');
};

// Remove the database on startup if reset flag is set
// This is used for testing purposes only
if (process.env.RESET_DB === 'true') {
  console.log('Resetting database...');
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
}

dbConnect();

module.exports = {
  db,
  API_KEY,
  createDefaultAdminTeam
}; 