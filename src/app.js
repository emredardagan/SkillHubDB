const express = require('express');
const cors = require('cors');
const path = require('path');
const { PORT, HOST } = require('./config/config');
const { pool } = require('./config/db');
const { swaggerDocs } = require('./swagger/swagger');
const { apiKeyMiddleware } = require('./middlewares/auth');
const { jwtAuthMiddleware } = require('./middlewares/jwtAuth');

// Import routes
const teamsRoutes = require('./routes/teams');
const employeesRoutes = require('./routes/employees');
const dataRoutes = require('./routes/data');

// Initialize app
const app = express();

// Middleware
// CORS Cache Control
app.use((req, res, next) => {
  // Allow all domains
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, x-api-key, Authorization');
  
  // Disable browser cache
  res.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.header('Pragma', 'no-cache');
  res.header('Expires', '0');
  
  // Respond quickly for OPTIONS requests
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  
  next();
});

app.use(cors({
  origin: '*', // Allow all sources
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization', 'Origin', 'Accept', 'X-Requested-With'],
  credentials: false,
  preflightContinue: false,
  optionsSuccessStatus: 204,
  maxAge: 86400 // CORS cache duration (24 hours)
}));

// Increase JSON payload limit to 50MB to handle large data imports
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Setup Swagger
swaggerDocs(app);

// API route protection with API key (for all routes except GET /api/teams)
app.use('/api', (req, res, next) => {
  // Skip API key authentication for GET /api/teams (but not sub-routes)
  if (req.path === '/teams' && req.method === 'GET') {
    return next();
  }
  // Skip API key authentication for teams/register endpoint
  if (req.path === '/teams/register' && req.method === 'POST') {
    return next();
  }
  // Skip API key authentication for teams/login endpoint
  if (req.path === '/teams/login' && req.method === 'POST') {
    return next();
  }
  // Skip API key authentication for teams/:teamId/employees endpoint
  if (req.path.match(/^\/teams\/\d+\/employees$/) && req.method === 'GET') {
    return next();
  }
  // Skip API key authentication for teams/:teamId/employees-with-password endpoint
  if (req.path.match(/^\/teams\/\d+\/employees-with-password$/) && req.method === 'GET') {
    return next();
  }
  // Apply API key authentication for all other routes
  return apiKeyMiddleware(req, res, next);
});

// Conditional JWT middleware - skip for register, login, and GET /api/teams
app.use('/api', (req, res, next) => {
  // Skip JWT authentication for register, login endpoints, and GET /api/teams
  if ((req.path === '/teams/register' || req.path === '/teams/login') && req.method === 'POST') {
    return next();
  }
  if (req.path === '/teams' && req.method === 'GET') {
    return next();
  }
  // Skip JWT authentication for teams/:teamId/employees endpoint
  if (req.path.match(/^\/teams\/\d+\/employees$/) && req.method === 'GET') {
    return next();
  }
  // Skip JWT authentication for teams/:teamId/employees-with-password endpoint
  if (req.path.match(/^\/teams\/\d+\/employees-with-password$/) && req.method === 'GET') {
    return next();
  }
  // Skip JWT authentication for employee/skills endpoint (employee login)
  if (req.path === '/employee/skills' && req.method === 'POST') {
    return next();
  }
  // Skip JWT authentication for employee/login endpoint
  if (req.path === '/employee/login' && req.method === 'POST') {
    return next();
  }
  // // Skip JWT authentication for data import endpoints (temporary for testing)
  // if ((req.path === '/save' || req.path === '/reset') && req.method === 'POST') {
  //   return next();
  // }
  // // Skip JWT authentication for teamData endpoint (temporary for testing)
  // if (req.path.startsWith('/teamData/') && req.method === 'GET') {
  //   return next();
  // }
  // Apply JWT authentication for all other routes
  return jwtAuthMiddleware(req, res, next);
});

// Routes
app.use('/api/teams', teamsRoutes);
app.use('/api/employee', employeesRoutes);
app.use('/api', dataRoutes);

// Process shutdown events
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  closeServer();
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  closeServer();
});

// Close server cleanly
async function closeServer() {
  try {
    await pool.end();
    console.log('Database connection closed');
  } catch (err) {
    console.error('Error closing database:', err.message);
  }
  
  // Close server
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
}

// Start the server
const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`API Documentation (local): http://localhost:${PORT}/api-docs`);
  console.log(`API Documentation (network): http://<server-ip>:${PORT}/api-docs`);
});

module.exports = app; 