const express = require('express');
const router = express.Router();
const { query, createDefaultAdminTeam } = require('../../config/db');
const { importData, getJsonData } = require('../../utils/dataHelpers');

/**
 * @swagger
 * components:
 *   schemas:
 *     ImportData:
 *       type: object
 *       required:
 *         - teamName
 *         - employees
 *         - groups
 *       properties:
 *         teamName:
 *           type: string
 *           description: Name of the team
 *         teamDescription:
 *           type: string
 *           description: Description of the team
 *         exportDate:
 *           type: string
 *           format: date-time
 *           description: Date when the data was exported
 *         employees:
 *           type: array
 *           items:
 *             type: object
 *             required:
 *               - name
 *               - email
 *             properties:
 *               name:
 *                 type: string
 *                 description: Name of the employee
 *               email:
 *                 type: string
 *                 description: Email of the employee
 *               position:
 *                 type: string
 *                 description: Position of the employee
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - skillId
 *                     - score
 *                   properties:
 *                     skillId:
 *                       type: string
 *                       description: ID of the skill
 *                     score:
 *                       type: number
 *                       description: Score of the skill
 *                     selfScore:
 *                       type: number
 *                       description: Employee self-assessment score of the skill
 *         groups:
 *           type: array
 *           items:
 *             type: object
 *             required:
 *               - id
 *               - name
 *               - skills
 *             properties:
 *               id:
 *                 type: string
 *                 description: ID of the group
 *               name:
 *                 type: string
 *                 description: Name of the group
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - id
 *                     - name
 *                   properties:
 *                     id:
 *                       type: string
 *                       description: ID of the skill
 *                     name:
 *                       type: string
 *                       description: Name of the skill
 *                     description:
 *                       type: string
 *                       description: Description of the skill
 */

/**
 * @swagger
 * /api/save:
 *   post:
 *     summary: Save team data - updates existing team if it already exists
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ImportData'
 *     responses:
 *       200:
 *         description: Data saved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 teamName:
 *                   type: string
 *                 employeeCount:
 *                   type: integer
 *                 groupCount:
 *                   type: integer
 *                 isUpdate:
 *                   type: boolean
 *                   description: True if the team was updated, false if it was created
 *             example:
 *               message: "Team data saved successfully"
 *               teamName: "Engineering Team"
 *               employeeCount: 5
 *               groupCount: 3
 *               isUpdate: false
 *       400:
 *         description: Invalid data format
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/save', (req, res) => {
  const data = req.body;
  
  if (!data || !data.teamName || !data.employees || !data.groups) {
    return res.status(400).json({ error: 'Invalid data format' });
  }

  // Process data and insert into database
  importData(data)
    .then((result) => {
      res.json({ 
        message: `Team data ${result.isUpdate ? 'updated' : 'saved'} successfully`,
        teamName: data.teamName,
        employeeCount: data.employees.length,
        groupCount: data.groups.length,
        isUpdate: result.isUpdate
      });
    })
    .catch(err => {
      // Log detailed error information
      console.error('=== IMPORT DATA ERROR ===');
      console.error('Error message:', err.message);
      console.error('Error stack:', err.stack);
      console.error('Team name:', data.teamName);
      console.error('Employee count:', data.employees?.length || 0);
      console.error('Group count:', data.groups?.length || 0);
      if (data.employees && data.employees.length > 0) {
        console.error('First employee:', data.employees[0].name);
        if (data.employees[0].skills) {
          console.error('First employee skills count:', data.employees[0].skills.length);
          if (data.employees[0].skills.length > 0) {
            console.error('First skill:', JSON.stringify(data.employees[0].skills[0], null, 2));
          }
        }
      }
      console.error('========================');
      res.status(500).json({ error: err.message });
    });
});

/**
 * @swagger
 * /api/reset:
 *   post:
 *     summary: Reset the database completely, removing all data
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: Database reset successfully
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
router.post('/reset', async (req, res) => {
  const client = require('../../config/db').pool;
  
  try {
    await client.query('BEGIN');
    
    // Delete all data from tables in correct order (foreign key constraints)
    await client.query('DELETE FROM employee_skills');
    await client.query('DELETE FROM skills');
    await client.query('DELETE FROM skill_groups');
    await client.query('DELETE FROM employees');
    
    // Delete all teams EXCEPT the System Admin team
    await client.query("DELETE FROM teams WHERE name != 'System Admin'");
    
    await client.query('COMMIT');
    
    // Recreate admin team if it was accidentally deleted
    try {
      await createDefaultAdminTeam();
    } catch (adminErr) {
      console.error('Failed to recreate admin team after reset:', adminErr.message);
    }
    
    res.json({ 
      message: 'Database reset successfully. All data has been deleted except System Admin team.'
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/teamData/{teamId}:
 *   get:
 *     summary: Get team data by team ID
 *     description: Returns team data with different levels of detail based on authentication. Super admin tokens (System Admin team) receive comprehensive data including passwords, manager scores, and self scores for all employees. Regular team tokens receive standard team data without sensitive information.
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Team ID
 *     responses:
 *       200:
 *         description: Team data (format varies based on authentication level)
 *         content:
 *           application/json:
 *             schema:
 *               oneOf:
 *                 - $ref: '#/components/schemas/ImportData'
 *                 - $ref: '#/components/schemas/SuperAdminTeamData'
 *       404:
 *         description: Team not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/teamData/:teamId', async (req, res) => {
  const { teamId } = req.params;
  
  try {
    // Check if this is a super admin request (System Admin team ID = 1)
    const isSuperAdmin = req.team && req.team.id === 1;
    
    // Get team data - include password if super admin
    const teamQuery = isSuperAdmin 
      ? 'SELECT id, name as teamName, description, exportdate as exportDate, password FROM teams WHERE id = $1'
      : 'SELECT id, name as teamName, exportdate as exportDate FROM teams WHERE id = $1';
      
    const teamResult = await query(teamQuery, [teamId]);
    
    if (teamResult.rows.length === 0) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    const team = teamResult.rows[0];
    
    // Get employees with their skills (simplified version)
    const employeesResult = await query(`
      SELECT 
        e.id, 
        e.name, 
        e.email, 
        e.position,
        COALESCE(
          json_agg(
            json_build_object(
              'skillId', s.id,
              'skillName', s.name,
              'score', COALESCE(es.score, 0),
                              'selfScore', COALESCE(es.self_score, 0)
            )
          ) FILTER (WHERE s.id IS NOT NULL), 
          '[]'
        ) as skills
      FROM employees e
      LEFT JOIN employee_skills es ON e.id = es.employee_id
      LEFT JOIN skills s ON es.skill_id = s.id
      WHERE e.team_id = $1
      GROUP BY e.id, e.name, e.email, e.position
      ORDER BY e.name
    `, [teamId]);
    
    // Get skill groups
    const groupsResult = await query(`
      SELECT 
        sg.id,
        sg.name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', s.id,
              'name', s.name,
              'description', s.description
            )
          ) FILTER (WHERE s.id IS NOT NULL), 
          '[]'
        ) as skills
      FROM skill_groups sg
      LEFT JOIN skills s ON sg.id = s.group_id
      WHERE sg.team_id = $1
      GROUP BY sg.id, sg.name
      ORDER BY sg.name
    `, [teamId]);
    
    const responseData = {
      teamName: team.teamname,
      exportDate: team.exportdate,
      employees: employeesResult.rows,
      groups: groupsResult.rows
    };
    
    if (isSuperAdmin && team.password) {
      responseData.password = team.password;
    }
    
    res.json(responseData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 