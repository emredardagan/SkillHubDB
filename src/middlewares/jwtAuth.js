const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');

/**
 * JWT Authentication Middleware
 * Verifies JWT token from Authorization header (Bearer token)
 */
const jwtAuthMiddleware = (req, res, next) => {
  // Get token from Authorization header
  const authHeader = req.headers.authorization;
  
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      error: 'Authorization header is required'
    });
  }
  
  // Check if it's a Bearer token
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authorization header must be in format: Bearer <token>'
    });
  }
  
  // Extract token
  const token = authHeader.substring(7); // Remove 'Bearer ' prefix
  
  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'JWT token is required'
    });
  }
  
  try {
    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check if this is a team token or employee token
    if (decoded.employeeId) {
      // Employee token - add employee info to request object
      req.employee = {
        id: decoded.employeeId,
        name: decoded.employeeName,
        email: decoded.employeeEmail,
        teamId: decoded.teamId,
        teamName: decoded.teamName
      };
      // Also add team info for backward compatibility
      req.team = {
        id: decoded.teamId,
        name: decoded.teamName
      };
    } else {
      // Team token - add team info to request object
      req.team = {
        id: decoded.teamId,
        name: decoded.teamName
      };
    }
    
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'JWT token has expired'
      });
    } else if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid JWT token'
      });
    } else {
      return res.status(401).json({
        success: false,
        error: 'JWT token verification failed'
      });
    }
  }
};

module.exports = {
  jwtAuthMiddleware
}; 