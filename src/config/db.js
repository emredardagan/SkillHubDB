const { Pool } = require('pg');
const { DB_CONFIG, API_KEY } = require('./config');

// Create PostgreSQL connection pool
const pool = new Pool(DB_CONFIG);

// Default admin team configuration
const DEFAULT_ADMIN_TEAM = {
  name: 'System Admin',
  description: 'Default system administrator team - Cannot be deleted',
  password: 'SkillHub2024!Admin#Secure$Pass' // Secure default password
};

// Function to create default admin team
async function createDefaultAdminTeam() {
  const client = await pool.connect();
  try {
    // Check if admin team already exists
    const existingTeam = await client.query('SELECT id FROM teams WHERE name = $1', [DEFAULT_ADMIN_TEAM.name]);
    
    // If admin team doesn't exist, create it
    if (existingTeam.rows.length === 0) {
      const exportDate = new Date().toISOString();
      
      const result = await client.query(
        'INSERT INTO teams (name, description, password, export_date) VALUES ($1, $2, $3, $4) RETURNING id',
        [DEFAULT_ADMIN_TEAM.name, DEFAULT_ADMIN_TEAM.description, DEFAULT_ADMIN_TEAM.password, exportDate]
      );
      
      console.log(`✅ Default admin team created successfully with ID: ${result.rows[0].id}`);
      console.log(`📋 Admin Team Name: ${DEFAULT_ADMIN_TEAM.name}`);
      console.log(`🔐 Admin Team Password: ${DEFAULT_ADMIN_TEAM.password}`);
      console.log('⚠️  IMPORTANT: This admin team cannot be deleted through normal operations');
      return result.rows[0].id;
    } else {
      console.log('✅ Default admin team already exists');
      return existingTeam.rows[0].id;
    }
  } catch (err) {
    console.error('Error creating default admin team:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

// Initialize database tables
async function initializeTables() {
  const client = await pool.connect();
  try {
    // Create teams table
    await client.query(`
      CREATE TABLE IF NOT EXISTS teams (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        description TEXT,
        export_date TIMESTAMP,
        password VARCHAR(255)
      )
    `);
    console.log('teams table ready');

    // Create employees table
    await client.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        team_id INTEGER REFERENCES teams(id),
        email VARCHAR(255),
        position VARCHAR(255),
        password VARCHAR(255)
      )
    `);
    console.log('employees table ready');

    // Create skill_groups table
    await client.query(`
      CREATE TABLE IF NOT EXISTS skill_groups (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        short_name VARCHAR(100),
        has_average INTEGER DEFAULT 0
      )
    `);
    console.log('skill_groups table ready');

    // Create skills table
    await client.query(`
      CREATE TABLE IF NOT EXISTS skills (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        group_id INTEGER REFERENCES skill_groups(id) ON DELETE SET NULL
      )
    `);
    console.log('skills table ready');

    // Create employee_skills table
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_skills (
        employee_id INTEGER REFERENCES employees(id),
        skill_id INTEGER REFERENCES skills(id),
        score DECIMAL(5,2),
        self_score DECIMAL(5,2),
        explanation TEXT,
        PRIMARY KEY (employee_id, skill_id)
      )
    `);
    console.log('employee_skills table ready');

    // Create default admin team after all tables are ready
    await createDefaultAdminTeam();

  } catch (err) {
    console.error('Error initializing database tables:', err.message);
    throw err;
  } finally {
    client.release();
  }
}

// Connect to the database and initialize tables
async function dbConnect() {
  try {
    await pool.connect();
    console.log('Connected to the PostgreSQL database.');
    await initializeTables();
  } catch (err) {
    console.error('Database connection error:', err.message);
    throw err;
  }
}

// Initialize database connection
dbConnect().catch(err => {
  console.error('Failed to initialize database:', err.message);
  process.exit(1);
});

module.exports = {
  pool,
  API_KEY,
  createDefaultAdminTeam,
  query: (text, params) => pool.query(text, params)
}; 