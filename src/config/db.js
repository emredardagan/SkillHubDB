const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { API_KEY } = require('./config');

// Define DB path
const DB_PATH = process.env.RESET_DB === 'true' ? ':memory:' : path.join(__dirname, '../../database.db');
console.log(`Using DB_PATH: ${DB_PATH}`); // For debugging test runs

// Create or open the database
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Failed to connect to database:', err.message);
  } else {
    console.log(`Connected to ${DB_PATH === ':memory:' ? 'in-memory' : 'file-based'} SQLite database.`);
  }
});

// Initialize tables
const dbReadyPromise = new Promise((resolve, reject) => {
  db.serialize(() => {
    const tablesToCreate = 5; // Number of CREATE TABLE IF NOT EXISTS statements
    let tablesCreated = 0;
    let firstError = null;

    const checkCompletion = (err) => {
      if (err && !firstError) {
        firstError = err;
        console.error('Error creating table:', err.message);
        // Potentially reject early, or let all attempts finish
      }
      tablesCreated++;
      if (tablesCreated === tablesToCreate) {
        if (firstError) {
          console.error('Database schema initialization failed for one or more tables.');
          reject(firstError);
        } else {
          console.log('All tables ready.');
          resolve();
        }
      }
    };

    // Schema has snake_case column names in the database but we'll map to camelCase in responses
    db.run(`
      CREATE TABLE IF NOT EXISTS teams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        exportDate TEXT,
        password TEXT NOT NULL
      )
    `, err => {
      if (!err) console.log('teams table ready');
      checkCompletion(err);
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
      if (!err) console.log('employees table ready');
      checkCompletion(err);
    });

    db.run(`
      CREATE TABLE IF NOT EXISTS skill_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        short_name TEXT,
        has_average INTEGER DEFAULT 0
      )
    `, err => {
      if (!err) console.log('skill_groups table ready');
      checkCompletion(err);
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
      if (!err) console.log('skills table ready');
      checkCompletion(err);
    });

    db.run(`
      CREATE TABLE IF NOT EXISTS employee_skills (
        employee_id INTEGER,
        skill_id INTEGER,
        score REAL,
        selfScore REAL,
        PRIMARY KEY (employee_id, skill_id),
        FOREIGN KEY (employee_id) REFERENCES employees(id),
        FOREIGN KEY (skill_id) REFERENCES skills(id)
      )
    `, err => {
      if (!err) console.log('employee_skills table ready');
      checkCompletion(err);
    });
  });
});

// Connect to the database
const dbConnect = () => {
  console.log('Connected to the SQLite database.');
};

// Remove the database on startup if reset flag is set AND we are not using in-memory
// This is used for testing purposes only
if (process.env.RESET_DB === 'true' && DB_PATH !== ':memory:') {
  console.log('Resetting file-based database...');
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH); // This line will cause an error if DB_PATH is :memory:
  }
}

dbConnect();

module.exports = {
  db,
  API_KEY,
  dbReadyPromise // Export the promise
}; 