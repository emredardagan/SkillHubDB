const { pool } = require('./src/config/db');

async function migrateSelfscore() {
  const client = await pool.connect();
  
  try {
    console.log('Starting migration: Renaming selfscore to self_score...');
    
    // Check if selfscore column exists
    const checkColumn = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'employee_skills' AND column_name = 'selfscore'
    `);
    
    if (checkColumn.rows.length === 0) {
      console.log('Column selfscore does not exist, checking for self_score...');
      
      const checkSelfScore = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'employee_skills' AND column_name = 'self_score'
      `);
      
      if (checkSelfScore.rows.length > 0) {
        console.log('✅ Column self_score already exists, migration not needed');
        return;
      } else {
        console.log('❌ Neither selfscore nor self_score column exists');
        return;
      }
    }
    
    // Rename the column
    await client.query('ALTER TABLE employee_skills RENAME COLUMN selfscore TO self_score');
    
    console.log('✅ Successfully renamed selfscore to self_score');
    
    // Verify the change
    const verify = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'employee_skills' AND column_name = 'self_score'
    `);
    
    if (verify.rows.length > 0) {
      console.log('✅ Migration verified successfully');
    } else {
      console.log('❌ Migration verification failed');
    }
    
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    client.release();
    await pool.end();
    process.exit();
  }
}

migrateSelfscore(); 