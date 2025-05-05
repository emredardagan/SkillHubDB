const sqlite3 = require('sqlite3').verbose();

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
    name TEXT NOT NULL UNIQUE,
    exportDate TEXT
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

module.exports = { db, createTables }; 