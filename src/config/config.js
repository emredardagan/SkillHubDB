const PORT = process.env.PORT || 4005;
const HOST = '0.0.0.0'; // Listen to all network interfaces

// Database configuration
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'postgres',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Dpxn.25'
};

// Fixed API key (UUID)
const API_KEY = process.env.API_KEY || '38f48b70-9005-4718-b865-aeb5b94d7457';

// JWT Secret for token signing
const JWT_SECRET = process.env.JWT_SECRET || 'skillhub-jwt-secret-key-2024';

module.exports = {
  PORT,
  HOST,
  DB_CONFIG,
  API_KEY,
  JWT_SECRET
}; 