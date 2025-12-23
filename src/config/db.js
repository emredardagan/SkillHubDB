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
        'INSERT INTO teams (name, description, password, exportdate) VALUES ($1, $2, $3, $4) RETURNING id',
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
        exportdate TIMESTAMP,
        password VARCHAR(255)
      )
    `);
    
    // Ensure id column is PRIMARY KEY if table already exists
    await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'teams_pkey' 
          AND table_name = 'teams'
        ) THEN
          ALTER TABLE teams ADD PRIMARY KEY (id);
        END IF;
      END $$;
    `);
    
    // Ensure sequence exists and is properly linked to teams.id
    // Check if sequence exists
    const sequenceCheck = await client.query(`
      SELECT 1 FROM pg_sequences WHERE sequencename = 'teams_id_seq'
    `);
    
    if (sequenceCheck.rows.length === 0) {
      // Create sequence if it doesn't exist
      await client.query(`CREATE SEQUENCE IF NOT EXISTS teams_id_seq`);
      
      // Get max id from teams table
      const maxIdResult = await client.query('SELECT COALESCE(MAX(id), 0) as max_id FROM teams');
      const maxId = parseInt(maxIdResult.rows[0].max_id) || 0;
      
      // Set sequence to start from max id + 1
      await client.query(`SELECT setval('teams_id_seq', $1, false)`, [maxId + 1]);
      
      // Link sequence to column
      await client.query(`ALTER TABLE teams ALTER COLUMN id SET DEFAULT nextval('teams_id_seq')`);
      
      // Set sequence ownership
      await client.query(`ALTER SEQUENCE teams_id_seq OWNED BY teams.id`);
    } else {
      // Sequence exists, ensure it's linked to the column
      await client.query(`ALTER TABLE teams ALTER COLUMN id SET DEFAULT nextval('teams_id_seq')`);
      
      // Update sequence value if needed (set to max id + 1 if current value is lower)
      const maxIdResult = await client.query('SELECT COALESCE(MAX(id), 0) as max_id FROM teams');
      const maxId = parseInt(maxIdResult.rows[0].max_id) || 0;
      const currentValResult = await client.query('SELECT last_value FROM teams_id_seq');
      const currentVal = parseInt(currentValResult.rows[0].last_value) || 0;
      
      if (maxId >= currentVal) {
        await client.query(`SELECT setval('teams_id_seq', $1, false)`, [maxId + 1]);
      }
    }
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
    
    // Add team_id column if it doesn't exist (for existing tables)
    await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'skill_groups' AND column_name = 'team_id'
        ) THEN
          ALTER TABLE skill_groups ADD COLUMN team_id INTEGER;
        END IF;
      END $$;
    `);
    
    // Add foreign key constraint if it doesn't exist
    await client.query(`
      DO $$ 
      BEGIN 
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints 
          WHERE constraint_name = 'skill_groups_team_id_fkey' 
          AND table_name = 'skill_groups'
        ) THEN
          ALTER TABLE skill_groups 
          ADD CONSTRAINT skill_groups_team_id_fkey 
          FOREIGN KEY (team_id) REFERENCES teams(id);
        END IF;
      END $$;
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
    // Test connection by running a simple query
    await pool.query('SELECT NOW()');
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