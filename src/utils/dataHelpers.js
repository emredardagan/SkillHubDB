const fs = require('fs');
const { query } = require('../config/db');
const { v4: uuidv4 } = require('uuid');

// Add employee skill helper function
async function addEmployeeSkill(employeeId, skillId, score, selfScore, explanation) {
  try {
    // Convert score to number (handle string, null, undefined)
    let scoreNum = null;
    if (score !== undefined && score !== null && score !== '') {
      scoreNum = typeof score === 'string' ? parseFloat(score) : Number(score);
      if (isNaN(scoreNum)) {
        scoreNum = null;
      }
    }
    
    // Convert selfScore to number (handle string, null, undefined)
    let selfScoreNum = null;
    if (selfScore !== undefined && selfScore !== null && selfScore !== '') {
      selfScoreNum = typeof selfScore === 'string' ? parseFloat(selfScore) : Number(selfScore);
      if (isNaN(selfScoreNum)) {
        selfScoreNum = null;
      }
    }
    
    // Check if the employee-skill relationship already exists
    const existingRecord = await query(
      'SELECT * FROM employee_skills WHERE employee_id = $1 AND skill_id = $2',
      [employeeId, skillId]
    );

    if (existingRecord.rows.length > 0) {
      // Update existing record
      await query(
        'UPDATE employee_skills SET score = $1, self_score = $2, explanation = $3 WHERE employee_id = $4 AND skill_id = $5',
        [scoreNum, selfScoreNum, explanation, employeeId, skillId]
      );
    } else {
      // Insert new record
      await query(
        'INSERT INTO employee_skills (employee_id, skill_id, score, self_score, explanation) VALUES ($1, $2, $3, $4, $5)',
        [employeeId, skillId, scoreNum, selfScoreNum, explanation]
      );
    }
  } catch (err) {
    throw err;
  }
}

// Add or get skill group helper function
async function addOrGetSkillGroup(groupName, shortName, hasAverage, teamId) {
  try {
    if (!teamId) {
      throw new Error(`TeamId is null for group: ${groupName}`);
    }
    
    // Convert hasAverage to integer (handle boolean, string, or number)
    let hasAverageInt = 0;
    if (hasAverage !== undefined && hasAverage !== null) {
      if (typeof hasAverage === 'boolean') {
        hasAverageInt = hasAverage ? 1 : 0;
      } else if (typeof hasAverage === 'string') {
        // Handle string "true"/"false" or "1"/"0"
        const lowerValue = hasAverage.toLowerCase().trim();
        hasAverageInt = (lowerValue === 'true' || lowerValue === '1') ? 1 : 0;
      } else if (typeof hasAverage === 'number') {
        hasAverageInt = hasAverage ? 1 : 0;
      }
    }
    
    // Check if group already exists for this team
    const existingGroup = await query(
      'SELECT id FROM skill_groups WHERE name = $1 AND team_id = $2', 
      [groupName, teamId]
    );
    
    if (existingGroup.rows.length > 0) {
      // Group exists, return its ID
      const groupId = existingGroup.rows[0].id;
      if (!groupId) {
        throw new Error(`Group ID is null for existing group: ${groupName}`);
      }
      return groupId;
    } else {
      // Create new group - use nextval() to get ID before INSERT, then use it
      // This ensures we have the ID even if RETURNING doesn't work
      let groupId = null;
      
      try {
        // Get next ID from sequence
        const nextvalResult = await query('SELECT nextval(\'skill_groups_id_seq\') as id');
        if (nextvalResult && nextvalResult.rows && nextvalResult.rows.length > 0) {
          const idValue = nextvalResult.rows[0].id;
          if (idValue !== null && idValue !== undefined) {
            groupId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
            if (!isNaN(groupId) && groupId > 0) {
              // Now INSERT with the ID we got
              await query(
                'INSERT INTO skill_groups (id, name, short_name, has_average, team_id) VALUES ($1, $2, $3, $4, $5)',
                [groupId, groupName, shortName || groupName.substring(0, 20), hasAverageInt, teamId]
              );
              return groupId;
            }
          }
        }
      } catch (seqErr) {
        console.error(`nextval() failed for group "${groupName}":`, seqErr.message);
        // Fallback: try INSERT without specifying ID and use SELECT
      }
      
      // Fallback: INSERT without ID, then SELECT
      const insertResult = await query(
        'INSERT INTO skill_groups (name, short_name, has_average, team_id) VALUES ($1, $2, $3, $4)',
        [groupName, shortName || groupName.substring(0, 20), hasAverageInt, teamId]
      );
      
      // Try to get ID using currval() (works if sequence was used)
      try {
        const currvalResult = await query('SELECT currval(\'skill_groups_id_seq\') as id');
        if (currvalResult && currvalResult.rows && currvalResult.rows.length > 0) {
          const idValue = currvalResult.rows[0].id;
          if (idValue !== null && idValue !== undefined) {
            groupId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
            if (!isNaN(groupId) && groupId > 0) {
              return groupId;
            }
          }
        }
      } catch (currvalErr) {
        // currval() failed, try SELECT
      }
      
      // Final fallback: SELECT (should work in same transaction)
      const selectResult = await query(
        'SELECT id FROM skill_groups WHERE name = $1 AND team_id = $2 ORDER BY id DESC LIMIT 1',
        [groupName, teamId]
      );
      
      if (selectResult && selectResult.rows && selectResult.rows.length > 0) {
        const idValue = selectResult.rows[0].id;
        if (idValue !== null && idValue !== undefined && idValue !== 'null') {
          groupId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
          if (!isNaN(groupId) && groupId > 0) {
            return groupId;
          }
        }
      }
      
      throw new Error(`Failed to get group ID after insert for group: ${groupName}. Insert rowCount: ${insertResult.rowCount}`);
    }
  } catch (err) {
    console.error(`Error in addOrGetSkillGroup for "${groupName}":`, err.message);
    throw err;
  }
}

// Add or get skill helper function
async function addOrGetSkill(skillName, groupId, description) {
  try {
    if (!groupId) {
      throw new Error(`GroupId is null for skill: ${skillName}`);
    }
    
    // Check if skill already exists in this group
    const existingSkill = await query(
      'SELECT id FROM skills WHERE name = $1 AND group_id = $2', 
      [skillName, groupId]
    );
    
    if (existingSkill.rows.length > 0) {
      // Skill exists, return its ID
      const skillId = existingSkill.rows[0].id;
      if (!skillId) {
        throw new Error(`Skill ID is null for existing skill: ${skillName}`);
      }
      return skillId;
    } else {
      // Create new skill - use nextval() to get ID before INSERT, then use it
      // This ensures we have the ID even if RETURNING doesn't work
      let skillId = null;
      
      try {
        // Get next ID from sequence
        const nextvalResult = await query('SELECT nextval(\'skills_id_seq\') as id');
        if (nextvalResult && nextvalResult.rows && nextvalResult.rows.length > 0) {
          const idValue = nextvalResult.rows[0].id;
          if (idValue !== null && idValue !== undefined) {
            skillId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
            if (!isNaN(skillId) && skillId > 0) {
              // Now INSERT with the ID we got
              await query(
                'INSERT INTO skills (id, name, group_id, description) VALUES ($1, $2, $3, $4)',
                [skillId, skillName, groupId, description || '']
              );
              return skillId;
            }
          }
        }
      } catch (seqErr) {
        console.error(`nextval() failed for skill "${skillName}":`, seqErr.message);
        // Fallback: try INSERT without specifying ID and use SELECT
      }
      
      // Fallback: INSERT without ID, then SELECT
      const insertResult = await query(
        'INSERT INTO skills (name, group_id, description) VALUES ($1, $2, $3)',
        [skillName, groupId, description || '']
      );
      
      // Try to get ID using currval() (works if sequence was used)
      try {
        const currvalResult = await query('SELECT currval(\'skills_id_seq\') as id');
        if (currvalResult && currvalResult.rows && currvalResult.rows.length > 0) {
          const idValue = currvalResult.rows[0].id;
          if (idValue !== null && idValue !== undefined) {
            skillId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
            if (!isNaN(skillId) && skillId > 0) {
              return skillId;
            }
          }
        }
      } catch (currvalErr) {
        // currval() failed, try SELECT
      }
      
      // Final fallback: SELECT (should work in same transaction)
      const selectResult = await query(
        'SELECT id FROM skills WHERE name = $1 AND group_id = $2 ORDER BY id DESC LIMIT 1',
        [skillName, groupId]
      );
      
      if (selectResult && selectResult.rows && selectResult.rows.length > 0) {
        const idValue = selectResult.rows[0].id;
        if (idValue !== null && idValue !== undefined && idValue !== 'null') {
          skillId = typeof idValue === 'string' ? parseInt(idValue) : idValue;
          if (!isNaN(skillId) && skillId > 0) {
            return skillId;
          }
        }
      }
      
      throw new Error(`Failed to get skill ID after insert for skill: ${skillName}`);
    }
  } catch (err) {
    console.error(`Error in addOrGetSkill for "${skillName}":`, err.message);
    throw err;
  }
}

// Data import function
async function importData(data) {
  try {
    // Start transaction
    await query('BEGIN');

    // Check if team already exists
    const teamResult = await query('SELECT id FROM teams WHERE name = $1', [data.teamName]);
    
    const teamExists = teamResult.rows.length > 0;
    let teamId;

    if (teamExists) {
      teamId = teamResult.rows[0].id;
      
      // Delete employee skills, skills, and employees for this team
      await query('DELETE FROM employee_skills WHERE employee_id IN (SELECT id FROM employees WHERE team_id = $1)', [teamId]);
      await query('DELETE FROM employees WHERE team_id = $1', [teamId]);
      await query('DELETE FROM skills WHERE group_id IN (SELECT id FROM skill_groups WHERE team_id = $1)', [teamId]);
      await query('DELETE FROM skill_groups WHERE team_id = $1', [teamId]);
      
      // Update team data
      const teamDescription = data.teamDescription || '';
      const exportDate = data.exportDate || new Date().toISOString();
      
      await query(
        'UPDATE teams SET description = $1, exportdate = $2 WHERE id = $3',
        [teamDescription, exportDate, teamId]
      );
    } else {
      // Create new team
      const teamDescription = data.teamDescription || '';
      const exportDate = data.exportDate || new Date().toISOString();
      const teamPassword = uuidv4().substring(0, 8);
      
      const newTeamResult = await query(
        'INSERT INTO teams (name, description, exportdate, password) VALUES ($1, $2, $3, $4) RETURNING id',
        [data.teamName, teamDescription, exportDate, teamPassword]
      );
      teamId = newTeamResult.rows[0].id;
    }

    // Process groups and skills first
    const skillMap = {}; // Map skill names to IDs (case-insensitive, trimmed)
    const skillMapOriginal = {}; // Map original skill names to IDs (for error messages)
    const groupMap = {}; // Map group names to IDs (for quick lookup)
    
    // Helper function to normalize skill names for matching
    const normalizeSkillName = (name) => {
      if (!name) return '';
      // Convert to lowercase, trim, and normalize whitespace (multiple spaces to single space)
      return name.toLowerCase().trim().replace(/\s+/g, ' ');
    };
    
    // Helper function to add skill to skillMap with all variations
    const addSkillToMap = (skillName, skillId) => {
      skillMapOriginal[skillName] = skillId;
      const normalizedName = normalizeSkillName(skillName);
      const lowerTrimmed = skillName.toLowerCase().trim();
      
      skillMap[skillName] = skillId;
      skillMap[normalizedName] = skillId;
      skillMap[lowerTrimmed] = skillId;
      skillMap[skillName.trim()] = skillId;
      skillMap[normalizeSkillName(skillName.trim())] = skillId;
    };
    
    for (const group of data.groups) {
      const groupId = await addOrGetSkillGroup(group.name, group.shortName, group.hasAverage, teamId);
      // Store group in map for quick lookup
      groupMap[group.name] = groupId;
      groupMap[group.name.toLowerCase().trim()] = groupId;
      groupMap[normalizeSkillName(group.name)] = groupId;
      
      for (const skill of group.skills) {
        if (!groupId) {
          console.error(`ERROR: groupId is null for group "${group.name}"`);
          throw new Error(`Group ID is null for group: ${group.name}`);
        }
        const skillId = await addOrGetSkill(skill.name, groupId, skill.description || '');
        if (!skillId) {
          console.error(`ERROR: skillId is null for skill "${skill.name}" in group "${group.name}"`);
          throw new Error(`Failed to create or get skill: ${skill.name} in group: ${group.name}`);
        }
        addSkillToMap(skill.name, skillId);
        console.log(`Added skill to map: "${skill.name}" (ID: ${skillId}) in group "${group.name}"`);
      }
    }

    // Process employees
    for (const employee of data.employees) {
      // Add employee
      const employeeResult = await query(
        'INSERT INTO employees (name, team_id, email, position, password) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [employee.name, teamId, employee.email, employee.position, employee.password || null]
      );
      const employeeId = employeeResult.rows[0].id;

      // Add employee skills
      if (employee.skills && Array.isArray(employee.skills)) {
        for (const skillData of employee.skills) {
          // Support both skillId and skillName
          let skillId;
          if (skillData.skillId) {
            // If skillId is provided, use it directly
            skillId = skillData.skillId;
          } else {
            // Try to find skill by name (support multiple formats)
            const skillName = skillData.skillName || skillData.skill;
            if (skillName) {
              // Prepare all variations for caching
              const variations = [
                skillName,                                    // Exact match
                skillName.trim(),                            // Trimmed
                skillName.toLowerCase().trim(),              // Lowercase + trimmed
                normalizeSkillName(skillName),               // Normalized
                normalizeSkillName(skillName.trim()),        // Trimmed then normalized
                skillName.replace(/\s+/g, ' ').trim(),       // Normalize whitespace manually
                skillName.replace(/\s+/g, ' ').toLowerCase().trim() // All transformations
              ];
              
              // First try skillMap cache (fast lookup)
              for (const variation of variations) {
                if (skillMap[variation]) {
                  skillId = skillMap[variation];
                  break;
                }
              }
              
              // Debug: Log if skill not found in cache
              if (!skillId) {
                console.log(`Skill not found in cache: "${skillName}". Trying database lookup...`);
              }
              
              // If not found in cache, search in database directly (more reliable)
              // This is the primary lookup method to ensure we find the skill
              if (!skillId) {
                try {
                  // Normalize the search name
                  const normalizedSearchName = normalizeSkillName(skillName.trim());
                  
                  // Search in database - try multiple strategies
                  let dbSkillResult = null;
                  
                  // Strategy 1: Normalized exact match (most reliable)
                  dbSkillResult = await query(
                    `SELECT id, name FROM skills 
                     WHERE LOWER(TRIM(REGEXP_REPLACE(name, '\\s+', ' ', 'g'))) = $1
                     AND group_id IN (SELECT id FROM skill_groups WHERE team_id = $2) 
                     LIMIT 1`,
                    [normalizedSearchName, teamId]
                  );
                  
                  // Strategy 2: If not found, try case-insensitive exact match
                  if (!dbSkillResult || dbSkillResult.rows.length === 0) {
                    dbSkillResult = await query(
                      `SELECT id, name FROM skills 
                       WHERE LOWER(name) = LOWER($1)
                       AND group_id IN (SELECT id FROM skill_groups WHERE team_id = $2) 
                       LIMIT 1`,
                      [skillName.trim(), teamId]
                    );
                  }
                  
                  // Strategy 3: If still not found, try exact match as-is
                  if (!dbSkillResult || dbSkillResult.rows.length === 0) {
                    dbSkillResult = await query(
                      `SELECT id, name FROM skills 
                       WHERE name = $1
                       AND group_id IN (SELECT id FROM skill_groups WHERE team_id = $2) 
                       LIMIT 1`,
                      [skillName, teamId]
                    );
                  }
                  
                  if (dbSkillResult && dbSkillResult.rows.length > 0) {
                    skillId = dbSkillResult.rows[0].id;
                    const dbSkillName = dbSkillResult.rows[0].name;
                    
                    // Cache it for future lookups with all variations
                    for (const variation of variations) {
                      skillMap[variation] = skillId;
                    }
                    // Also cache the database skill name and its variations
                    skillMap[dbSkillName] = skillId;
                    skillMap[normalizeSkillName(dbSkillName)] = skillId;
                    skillMap[dbSkillName.toLowerCase().trim()] = skillId;
                    skillMap[dbSkillName.trim()] = skillId;
                  }
                } catch (dbErr) {
                  // Log error but continue to create new skill below
                  console.error('Database lookup error for skill:', skillName, dbErr.message);
                }
              }
              
              // If skill still not found, create it
              if (!skillId && skillName) {
                try {
                  // Try to find groupName from skillData or find matching group from data.groups
                  let groupName = skillData.groupName;
                  let groupInfo = null;
                  
                  // If groupName not provided, try to find it from data.groups by matching skill name
                  if (!groupName && data.groups) {
                    for (const group of data.groups) {
                      if (group.skills && Array.isArray(group.skills)) {
                        const foundSkill = group.skills.find(s => 
                          s.name === skillName || 
                          s.name.toLowerCase().trim() === skillName.toLowerCase().trim() ||
                          normalizeSkillName(s.name) === normalizeSkillName(skillName)
                        );
                        if (foundSkill) {
                          groupName = group.name;
                          groupInfo = group;
                          break;
                        }
                      }
                    }
                  } else if (groupName && data.groups) {
                    // Find group info from data.groups
                    groupInfo = data.groups.find(g => 
                      g.name === groupName || 
                      g.name.toLowerCase().trim() === groupName.toLowerCase().trim()
                    );
                  }
                  
                  // If we have a groupName, find or create the group
                  if (groupName) {
                    let groupId = groupMap[groupName] || groupMap[groupName.toLowerCase().trim()] || groupMap[normalizeSkillName(groupName)];
                    
                    if (!groupId) {
                      // Group not found in map, search in database
                      const dbGroupResult = await query(
                        `SELECT id FROM skill_groups 
                         WHERE LOWER(TRIM(name)) = LOWER(TRIM($1)) AND team_id = $2 
                         LIMIT 1`,
                        [groupName, teamId]
                      );
                      
                      if (dbGroupResult.rows.length > 0) {
                        groupId = dbGroupResult.rows[0].id;
                      } else {
                        // Create new group if not found
                        groupId = await addOrGetSkillGroup(
                          groupName,
                          groupInfo?.shortName || groupName.substring(0, 20),
                          groupInfo?.hasAverage !== undefined ? groupInfo.hasAverage : true,
                          teamId
                        );
                      }
                      
                      // Cache the group
                      groupMap[groupName] = groupId;
                      groupMap[groupName.toLowerCase().trim()] = groupId;
                      groupMap[normalizeSkillName(groupName)] = groupId;
                    }
                    
                    // Now create the skill in this group
                    skillId = await addOrGetSkill(
                      skillName,
                      groupId,
                      skillData.description || ''
                    );
                    
                    // Add to skillMap with all variations
                    addSkillToMap(skillName, skillId);
                    
                    console.log(`Created new skill: "${skillName}" in group "${groupName}" (ID: ${skillId})`);
                  }
                } catch (createErr) {
                  console.error('Error creating skill:', skillName, createErr.message);
                  console.error('Stack:', createErr.stack);
                  // Don't throw here, let it fall through to the error below
                }
              }
            }
          }
          
          if (!skillId) {
            const skillIdentifier = skillData.skillName || skillData.skill || skillData.skillId || 'unknown';
            const availableSkills = Object.keys(skillMapOriginal).join(', ');
            
            // Detailed error logging
            console.error('=== SKILL NOT FOUND ERROR ===');
            console.error('Skill name:', skillIdentifier);
            console.error('Group name:', skillData.groupName || 'not provided');
            console.error('Employee:', employee.name);
            console.error('SkillMap size:', Object.keys(skillMap).length);
            console.error('SkillMapOriginal size:', Object.keys(skillMapOriginal).length);
            console.error('Available skills in map:', Object.keys(skillMapOriginal).slice(0, 10).join(', '), '...');
            if (skillData.skillName || skillData.skill) {
              const skillNameForVariations = skillData.skillName || skillData.skill;
              const variations = [
                skillNameForVariations,
                skillNameForVariations.trim(),
                skillNameForVariations.toLowerCase().trim(),
                normalizeSkillName(skillNameForVariations),
                normalizeSkillName(skillNameForVariations.trim()),
                skillNameForVariations.replace(/\s+/g, ' ').trim(),
                skillNameForVariations.replace(/\s+/g, ' ').toLowerCase().trim()
              ];
              console.error('Tried variations:', variations);
            }
            console.error('GroupMap keys:', Object.keys(groupMap));
            console.error('=============================');
            
            throw new Error(`Skill not found: "${skillIdentifier}". Available skills: ${availableSkills || 'none'}`);
          }

          // Support both 'rating' and 'score' field names
          const score = skillData.rating !== undefined ? skillData.rating : skillData.score;
          const selfScore = skillData.selfScore !== undefined ? skillData.selfScore : null;

          await addEmployeeSkill(employeeId, skillId, score, selfScore, skillData.explanation || '');
        }
      }
    }

    // Commit transaction
    await query('COMMIT');
    
    return { 
      success: true, 
      teamId: teamId, 
      isUpdate: teamExists 
    };
  } catch (err) {
    // Rollback transaction
    await query('ROLLBACK');
    throw err;
  }
}

// Get JSON data function (simplified for basic functionality)
function getJsonData() {
  try {
    const data = fs.readFileSync('data.json', 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading data.json:', err.message);
    return null;
  }
}

module.exports = {
  importData,
  getJsonData,
  addEmployeeSkill,
  addOrGetSkillGroup,
  addOrGetSkill
}; 