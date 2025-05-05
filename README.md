# SkillHubDB

SkillHubDB is a central SQLite database and API server for Skill Spark and Growth Skill Pro applications. The application is designed for team and employee skill management.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [Project Structure](#project-structure)
- [API Documentation](#api-documentation)
- [Database Schema](#database-schema)
- [License](#license)

## Overview

SkillHubDB provides a central database for team and employee-based skill management. It is developed with a modular architecture, accepting data in JSON format and storing it in an SQLite database.

## Features

- **Modular Structure**: Modular architecture for easy maintenance and development
- **RESTful API**: Comprehensive API documented with Swagger
- **Real-time Data Management**: Easily manage teams and employee skills
- **Secure API Access**: Endpoints protected with API keys
- **Database Management**: Easy data management with Reset and Save APIs

## Tech Stack

- **Backend**: Node.js and Express
- **Database**: SQLite
- **Documentation**: Swagger (OpenAPI 3.0)
- **Package Manager**: npm

## Installation

Follow these steps to set up the project in your local environment:

1. Clone the repository:

```bash
git clone https://github.com/emredardagan/SkillHubDB.git
cd SkillHubDB
```

2. Install dependencies:

```bash
npm install
```

3. Start the server:

```bash
npm run dev
```

4. Browse the API documentation in your browser:

```
http://localhost:4005/api-docs
```

## Project Structure

The project has a modular structure:

```
SkillHubDB/
├── src/                    # Source code
│   ├── config/             # Configuration files
│   │   ├── config.js       # General settings (PORT, HOST, API_KEY)
│   │   └── db.js           # Database connection and table creation
│   ├── middlewares/        # Middlewares
│   │   └── auth.js         # API key validation
│   ├── models/             # Model definitions
│   │   └── schemas.js      # Swagger schemas
│   ├── routes/             # API routes
│   │   ├── teams.js        # Team endpoints
│   │   ├── employees.js    # Employee endpoints
│   │   └── data.js         # Data management endpoints
│   ├── swagger/            # Swagger configuration
│   │   └── swagger.js      # Swagger settings
│   ├── utils/              # Helper functions
│   │   └── dataHelpers.js  # Data processing helpers
│   └── app.js              # Main application file
├── database.db             # SQLite database
├── data.json               # Sample data file
├── index.js                # Entry point for backward compatibility
└── package.json            # Project information and dependencies
```

## API Documentation

All APIs are documented with Swagger and accessible via the `/api-docs` endpoint. Main endpoints:

### Teams

- `GET /api/teams` - Lists all teams
- `GET /api/teams/{teamId}/employees` - Lists all employees of a team

### Employees

- `GET /api/employees/{employeeId}/skills` - Lists all skills of an employee

### Data Management

- `POST /api/save` - Saves team data (updates if the team already exists)
- `POST /api/reset` - Resets the database and imports all data from data.json
- `POST /api/reset-database` - Completely resets the database, does not load data

## Database Schema

SkillHubDB uses an SQLite database with the following tables:

### Teams

```sql
CREATE TABLE teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
)
```

### Employees

```sql
CREATE TABLE employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  team_id INTEGER,
  FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE CASCADE
)
```

### Skill Groups

```sql
CREATE TABLE skill_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  has_average BOOLEAN NOT NULL DEFAULT 0
)
```

### Skills

```sql
CREATE TABLE skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  group_id INTEGER,
  FOREIGN KEY (group_id) REFERENCES skill_groups (id) ON DELETE SET NULL
)
```

### Employee Skills

```sql
CREATE TABLE employee_skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  skill_id INTEGER NOT NULL,
  score INTEGER NOT NULL,
  FOREIGN KEY (employee_id) REFERENCES employees (id) ON DELETE CASCADE,
  FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE,
  UNIQUE(employee_id, skill_id)
)
```

## License

This project is licensed under the MIT License. See the `LICENSE` file for more information.
