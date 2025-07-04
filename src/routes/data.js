const express = require('express');
const router = express.Router();

// Import sub-routers
const importRouter = require('./data/import');
const adminRouter = require('./data/admin');
const schemaRouter = require('./data/schema');

/**
 * @swagger
 * tags:
 *   - name: Data
 *     description: Data import APIs
 *   - name: Admin
 *     description: Super Admin APIs for comprehensive team management
 */

// Use sub-routers
router.use('/', importRouter);
router.use('/admin', adminRouter);
router.use('/', schemaRouter);

module.exports = router; 