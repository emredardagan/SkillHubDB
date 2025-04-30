SkillHubDB
SkillHubDB is a centralized SQLite database powering Growth Skill Pro and Skill Spark, designed to manage skill assessments for managers and employees. Built with Node.js, it securely stores and integrates ratings to support skill development and progress tracking.
Table of Contents

Overview
Features
Tech Stack
Installation
Usage
Database Schema
Contributing
License

Overview
SkillHubDB serves as the backbone for Growth Skill Pro (a skill development platform) and Skill Spark (a self-assessment tool). It enables:

Managers to securely record employee skill ratings.
Employees to submit self-assessments without accessing manager ratings.
Seamless integration of both datasets for progress analysis.

The database is lightweight, secure, and optimized for small to medium-scale skill management systems.
Features

Secure Data Separation: Manager and employee ratings are stored in distinct tables to ensure privacy.
Efficient Integration: Combines manager and self-assessments for comprehensive skill insights.
Lightweight: Uses SQLite for easy setup and minimal resource usage.
Node.js Backend: RESTful API endpoints for seamless data management.
Scalable Design: Ready for future enhancements like authentication or additional metrics.

Tech Stack

Backend: Node.js with Express
Database: SQLite
Dependencies: sqlite3, express

Installation
Follow these steps to set up SkillHubDB locally:

Clone the repository:
git clone https://github.com/your-username/SkillHubDB.git
cd SkillHubDB


Install dependencies:
npm install


Initialize the database:

The SQLite database (database.db) is automatically created when you run the server.
Tables (manager_ratings and self_ratings) are set up on startup.


Run the server:
node server.js

The server will start at http://localhost:3000.


Usage
SkillHubDB provides RESTful API endpoints to interact with the database:

Save manager ratings (Growth Skill Pro):
curl -X POST http://localhost:3000/api/manager-ratings \
-H "Content-Type: application/json" \
-H "x-api-key: YOUR_SECRET_KEY" \
-d '{"employee_id":"123","name":"Ahmet","communication":8,"leadership":7}'


Save employee self-ratings (Skill Spark):
curl -X POST http://localhost:3000/api/self-ratings \
-H "Content-Type: application/json" \
-d '{"employee_id":"123","name":"Ahmet","communication":9,"leadership":6}'


Retrieve combined ratings (manager-only):
curl http://localhost:3000/api/combined-ratings/123 \
-H "x-api-key: YOUR_SECRET_KEY"


Frontend:

Place the Skill Spark HTML form (public/index.html) in the public folder to serve the self-assessment interface.
Access it at http://localhost:3000/index.html.



Database Schema
SkillHubDB uses two main tables:

manager_ratings:
CREATE TABLE manager_ratings (
    employee_id TEXT PRIMARY KEY,
    name TEXT,
    communication INTEGER,
    leadership INTEGER
);


self_ratings:
CREATE TABLE self_ratings (
    employee_id TEXT PRIMARY KEY,
    name TEXT,
    communication INTEGER,
    leadership INTEGER
);



The employee_id ensures unique entries and links manager and employee data for combined analysis.
Contributing
Contributions are welcome! To contribute:

Fork the repository.
Create a new branch (git checkout -b feature/your-feature).
Commit your changes (git commit -m "Add your feature").
Push to the branch (git push origin feature/your-feature).
Open a Pull Request.

Please ensure your code follows the project's coding standards and includes tests where applicable.
License
This project is licensed under the MIT License. See the LICENSE file for details.
