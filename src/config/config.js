const PORT = process.env.PORT || 4005;
const HOST = '0.0.0.0'; // Listen to all network interfaces

// Fixed API key (UUID)
const API_KEY = process.env.API_KEY || '38f48b70-9005-4718-b865-aeb5b94d7457';

// JWT Secret for token signing
const JWT_SECRET = process.env.JWT_SECRET || 'skillhub-jwt-secret-key-2024';

module.exports = {
  PORT,
  HOST,
  API_KEY,
  JWT_SECRET
}; 