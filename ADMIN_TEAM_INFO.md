# Default Admin Team - System Admin

## Overview
SkillHubDB now includes a default admin team that is automatically created when the database is initialized. This admin team provides system-level access and cannot be deleted through normal operations.

## Admin Team Details

- **Team Name**: `System Admin`
- **Team ID**: `2` (automatically assigned)
- **Password**: `SkillHub2024!Admin#Secure$Pass`
- **Description**: `Default system administrator team - Cannot be deleted`

## Features

### 1. Automatic Creation
- The admin team is automatically created when the database is first initialized
- If the admin team doesn't exist, it will be recreated during application startup
- The admin team is also recreated after database reset operations

### 2. Deletion Protection
- The System Admin team cannot be deleted through the DELETE `/api/teams/{teamId}` endpoint
- Attempting to delete the admin team returns a 403 Forbidden error
- During database reset operations, all teams are deleted EXCEPT the System Admin team

### 3. Reset Protection
- When using the `/api/reset` endpoint, all data is deleted except the System Admin team
- The admin team persists through database resets to ensure system access is maintained

## Usage

### Login as Admin
```bash
curl -X POST -H "Content-Type: application/json" \
  -d '{"teamId": 2, "password": "SkillHub2024!Admin#Secure$Pass"}' \
  http://localhost:4005/api/teams/login
```

### Response
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "team": {
    "id": 2,
    "name": "System Admin",
    "description": "Default system administrator team - Cannot be deleted"
  }
}
```

## Security Considerations

1. **Change Default Password**: While the default password is secure, consider changing it in production environments by modifying the `DEFAULT_ADMIN_TEAM.password` value in `src/config/db.js`

2. **Access Control**: The admin team has the same permissions as other teams but cannot be deleted, making it suitable for system administration tasks

3. **Monitoring**: Monitor admin team usage in production environments

## Technical Implementation

### Database Schema
The admin team is stored in the `teams` table with the same structure as regular teams:
```sql
CREATE TABLE teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  exportDate TEXT,
  password TEXT
)
```

### Code Location
- Admin team creation logic: `src/config/db.js`
- Deletion protection: `src/routes/teams.js`
- Reset protection: `src/routes/data.js`

## Troubleshooting

### Admin Team Not Created
If the admin team is not automatically created:
1. Check console logs for error messages
2. Ensure database permissions are correct
3. Restart the application

### Cannot Login
If you cannot login with the admin credentials:
1. Verify the team ID is correct (should be 2)
2. Check the password matches exactly
3. Ensure the team exists in the database

### Admin Team Accidentally Deleted
If the admin team is somehow deleted:
1. Restart the application - it will be recreated automatically
2. Or run a database reset operation - the admin team will be recreated

## Console Output
When the application starts, you should see output similar to:
```
✅ Default admin team created successfully with ID: 2
📋 Admin Team Name: System Admin
🔐 Admin Team Password: SkillHub2024!Admin#Secure$Pass
⚠️  IMPORTANT: This admin team cannot be deleted through normal operations
``` 