const PORT = process.env.PORT || 4005;
const HOST = '0.0.0.0'; // Listen to all network interfaces

// Fixed API key (UUID)
const API_KEY = process.env.API_KEY || '38f48b70-9005-4718-b865-aeb5b94d7457';

module.exports = {
  PORT,
  HOST,
  API_KEY
}; 