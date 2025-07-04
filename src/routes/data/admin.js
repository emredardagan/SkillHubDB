const express = require('express');
const router = express.Router();
const { query } = require('../../config/db');

/**
 * @swagger
 * /api/admin/teamDetails/{teamId}:
 *   get:
 *     summary: Get comprehensive team details (Super Admin only)
 *     description: Returns detailed team information including employee passwords, manager scores, and comprehensive statistics. Only accessible by System Admin team.
 *     tags: [Admin]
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
 *         description: Comprehensive team details
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuperAdminTeamData'
 *       404:
 *         description: Team not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/teamDetails/:teamId', async (req, res) => {
  const { teamId } = req.params;
  
  try {
    // Get comprehensive team data
    const teamResult = await query(
      'SELECT id, name, description, export_date as exportDate, password FROM teams WHERE id = $1', 
      [teamId]
    );
    
    if (teamResult.rows.length === 0) {
      return res.status(404).json({ error: 'Team not found' });
    }
    
    const team = teamResult.rows[0];
    
    // Get skill groups with skills for the team
    const groupsResult = await query(`
      SELECT DISTINCT 
        sg.id, 
        sg.name, 
        sg.short_name as shortName, 
        sg.has_average as hasAverage, 
        s.id as skillId, 
        s.name as skill, 
        s.description
      FROM skill_groups sg
      JOIN skills s ON s.group_id = sg.id
      JOIN employee_skills es ON es.skill_id = s.id
      JOIN employees e ON e.id = es.employee_id
      WHERE e.team_id = $1
      ORDER BY sg.id, s.id
    `, [teamId]);
    
    // Process groups and skills
    const skillGroups = [];
    const groupMap = {};
    
    groupsResult.rows.forEach(item => {
      if (!groupMap[item.name]) {
        groupMap[item.name] = {
          id: item.id,
          name: item.name,
          shortName: item.shortname,
          hasAverage: item.hasaverage,
          skills: []
        };
        skillGroups.push(groupMap[item.name]);
      }
      
      // Check if skill already exists in the array
      const existingSkill = groupMap[item.name].skills.find(s => s.id === item.skillid);
      
      if (!existingSkill) {
        groupMap[item.name].skills.push({
          id: item.skillid,
          name: item.skill,
          description: item.description || ''
        });
      }
    });
    
    // Get employees with comprehensive details
    const employeesResult = await query(`
      SELECT 
        e.id, 
        e.name,
        e.email,
        e.position,
        e.password,
        s.id as skillId,
        s.name as skill,
        s.description as skillDescription,
        s.group_id as groupId,
        sg.name as groupName,
        es.score,
        es.self_score as selfScore
      FROM 
        employees e
      LEFT JOIN 
        employee_skills es ON e.id = es.employee_id
      LEFT JOIN 
        skills s ON es.skill_id = s.id
      LEFT JOIN 
        skill_groups sg ON s.group_id = sg.id
      WHERE 
        e.team_id = $1
      ORDER BY e.id, s.id
    `, [teamId]);
    
    // Process employees
    const employees = [];
    const employeeMap = {};
    
    employeesResult.rows.forEach(item => {
      if (!employeeMap[item.name]) {
        employeeMap[item.name] = {
          id: item.id,
          name: item.name,
          email: item.email || '',
          position: item.position || '',
          password: item.password || '',
          overallAverage: 0,
          groupAverages: [],
          skills: []
        };
        employees.push(employeeMap[item.name]);
      }
      
      // Add skill to employee if skill exists
      if (item.skillid) {
        let rating = 'Not Evaluated';
        const score = item.score || 0;
        if (score >= 9) rating = 'Excellent';
        else if (score >= 8) rating = 'Very Strong';
        else if (score >= 7) rating = 'Strong';
        else if (score >= 6) rating = 'Good';
        else if (score >= 5) rating = 'Skilled';
        else if (score >= 4) rating = 'Competent';
        else if (score >= 3) rating = 'Intermediate';
        else if (score >= 2) rating = 'Beginner';
        else if (score >= 1) rating = 'Novice';
        
        employeeMap[item.name].skills.push({
          id: item.skillid,
          name: item.skill,
          description: item.skilldescription || '',
          score: score,
          selfScore: item.selfscore || 0,
          rating: rating,
          group: item.groupname || '',
          groupId: item.groupid || 0
        });
      }
    });
    
    // Calculate averages and statistics
    let totalScoreSum = 0;
    let totalSkillCount = 0;
    
    employees.forEach(emp => {
      if (emp.skills.length > 0) {
        const totalScore = emp.skills.reduce((sum, skill) => sum + (skill.score || 0), 0);
        emp.overallAverage = Math.round((totalScore / emp.skills.length) * 100) / 100;
        
        totalScoreSum += totalScore;
        totalSkillCount += emp.skills.length;
        
        // Calculate group averages
        const groupScores = {};
        const groupCounts = {};
        
        emp.skills.forEach(skill => {
          if (skill.group && skill.score) {
            if (!groupScores[skill.group]) {
              groupScores[skill.group] = 0;
              groupCounts[skill.group] = 0;
            }
            
            groupScores[skill.group] += skill.score;
            groupCounts[skill.group]++;
          }
        });
        
        // Add group averages to employee
        Object.keys(groupScores).forEach(group => {
          emp.groupAverages.push({
            groupName: group,
            average: Math.round((groupScores[group] / groupCounts[group]) * 100) / 100
          });
        });
      }
    });
    
    // Calculate team statistics
    const teamOverallAverage = totalSkillCount > 0 ? 
      Math.round((totalScoreSum / totalSkillCount) * 100) / 100 : 0;
    
    const totalUniqueSkills = new Set(
      skillGroups.flatMap(group => group.skills.map(skill => skill.id))
    ).size;
    
    const statistics = {
      totalEmployees: employees.length,
      totalSkillGroups: skillGroups.length,
      totalSkills: totalUniqueSkills,
      teamOverallAverage: teamOverallAverage
    };
    
    // Create comprehensive response
    const result = {
      team: {
        id: team.id,
        name: team.name,
        description: team.description || '',
        exportDate: team.exportdate,
        password: team.password
      },
      employees: employees,
      skillGroups: skillGroups,
      statistics: statistics
    };
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/admin/allEmployeesData:
 *   get:
 *     summary: Get all employees data across all teams (Super Admin only)
 *     description: Returns comprehensive data for all employees across all teams. Only accessible by System Admin team.
 *     tags: [Admin]
 *     security:
 *       - ApiKeyAuth: []
 *         BearerAuth: []
 *     responses:
 *       200:
 *         description: All employees data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 teams:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       teamId:
 *                         type: integer
 *                       teamName:
 *                         type: string
 *                       employees:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: integer
 *                             name:
 *                               type: string
 *                             email:
 *                               type: string
 *                             position:
 *                               type: string
 *                             password:
 *                               type: string
 *                             overallAverage:
 *                               type: number
 *                             skills:
 *                               type: array
 *                               items:
 *                                 type: object
 *                 totalEmployees:
 *                   type: integer
 *                 totalTeams:
 *                   type: integer
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/allEmployeesData', async (req, res) => {
  try {
    // Get all teams with their employees and skills
    const teamsResult = await query(`
      SELECT DISTINCT
        t.id as teamId,
        t.name as teamName,
        e.id as employeeId,
        e.name as employeeName,
        e.email,
        e.position,
        e.password,
        s.name as skillName,
        es.score,
        es.self_score as selfScore
      FROM teams t
      LEFT JOIN employees e ON t.id = e.team_id
      LEFT JOIN employee_skills es ON e.id = es.employee_id
      LEFT JOIN skills s ON es.skill_id = s.id
      WHERE t.name != 'System Admin'
      ORDER BY t.id, e.id, s.name
    `);
    
    // Process the data
    const teams = [];
    const teamMap = {};
    const employeeMap = {};
    
    teamsResult.rows.forEach(row => {
      // Create team if not exists
      if (!teamMap[row.teamid]) {
        const team = {
          teamId: row.teamid,
          teamName: row.teamname,
          employees: []
        };
        teamMap[row.teamid] = team;
        teams.push(team);
      }
      
      // Create employee if not exists and has data
      if (row.employeeid && !employeeMap[row.employeeid]) {
        const employee = {
          id: row.employeeid,
          name: row.employeename,
          email: row.email || '',
          position: row.position || '',
          password: row.password || '',
          overallAverage: 0,
          skills: []
        };
        employeeMap[row.employeeid] = employee;
        teamMap[row.teamid].employees.push(employee);
      }
      
      // Add skill if exists
      if (row.employeeid && row.skillname) {
        employeeMap[row.employeeid].skills.push({
          skillName: row.skillname,
          score: row.score || 0,
          selfScore: row.selfscore || 0
        });
      }
    });
    
    // Calculate averages
    let totalEmployees = 0;
    Object.values(employeeMap).forEach(employee => {
      if (employee.skills.length > 0) {
        const totalScore = employee.skills.reduce((sum, skill) => sum + skill.score, 0);
        employee.overallAverage = Math.round((totalScore / employee.skills.length) * 100) / 100;
      }
      totalEmployees++;
    });
    
    const result = {
      teams: teams,
      totalEmployees: totalEmployees,
      totalTeams: teams.length
    };
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router; 