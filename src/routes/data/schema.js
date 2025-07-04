const express = require('express');
const router = express.Router();
const { query } = require('../../config/db');

/**
 * @swagger
 * /api/update-schema:
 *   post:
 *     summary: Update database schema to add exportDate column
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: Database schema updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/update-schema', async (req, res) => {
  try {
    // PostgreSQL'de column eklemek için ALTER TABLE kullanıyoruz
    await query('ALTER TABLE teams ADD COLUMN IF NOT EXISTS export_date TEXT');
    
    res.json({ 
      message: 'Database schema updated successfully. Added export_date column to teams table.' 
    });
  } catch (err) {
    // Eğer column zaten varsa PostgreSQL bir error verebilir, ama IF NOT EXISTS kullandık
    if (err.message.includes('already exists')) {
      return res.json({ 
        message: 'Schema already updated. export_date column already exists.' 
      });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 