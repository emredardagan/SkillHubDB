const express = require('express');
const router = express.Router();

// Import sub-routers
const importRouter = require('./import');
const adminRouter = require('./admin');
const schemaRouter = require('./schema');

// Use sub-routers
router.use('/', importRouter);
router.use('/admin', adminRouter);
router.use('/', schemaRouter);

module.exports = router; 