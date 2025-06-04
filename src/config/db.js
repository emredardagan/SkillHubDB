const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { API_KEY } = require('./config');

// Define DB path
const DB_PATH = path.join(__dirname, '../../database.db');

// Create or open the database
const db = new sqlite3.Database(DB_PATH);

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
  API_KEY
}; 