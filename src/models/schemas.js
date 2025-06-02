/**
 * @swagger
 * components:
 *   schemas:
 *     Team:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Team ID
 *         name:
 *           type: string
 *           description: Team Name
 *         password:
 *           type: string
 *           description: Team Password
 *       example:
 *         id: 1
 *         name: Tardis
 *         password: team123
 *     Employee:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Employee ID
 *         name:
 *           type: string
 *           description: Employee Name
 *         team_id:
 *           type: integer
 *           description: Team ID
 *       example:
 *         id: 1
 *         name: Ahmet Yılmaz
 *         team_id: 1
 *     SkillGroup:
 *       type: object
 *       required:
 *         - name
 *         - shortName
 *       properties:
 *         id:
 *           type: integer
 *           description: Group ID
 *         name:
 *           type: string
 *           description: Group Name
 *         short_name:
 *           type: string
 *           description: Group Short Name
 *         has_average:
 *           type: boolean
 *           description: Group Average Calculated?
 *       example:
 *         id: 1
 *         name: Programming Languages
 *         short_name: Lang
 *         has_average: true
 *     Skill:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Skill ID
 *         name:
 *           type: string
 *           description: Skill Name
 *         group_id:
 *           type: integer
 *           description: Group ID
 *         description:
 *           type: string
 *           description: Skill Description
 *       example:
 *         id: 1
 *         name: JavaScript
 *         group_id: 1
 *         description: JavaScript is a programming language that conforms to the ECMAScript specification.
 *     EmployeeSkill:
 *       type: object
 *       properties:
 *         skill_id:
 *           type: integer
 *           description: Skill ID
 *         group_id:
 *           type: integer
 *           description: Group ID
 *         score:
 *           type: integer
 *           description: Skill Score (1-5)
 *         selfScore:
 *           type: integer
 *           description: Employee Self-Assessment Score (1-5)
 *       example:
 *         skill_id: 1
 *         group_id: 1
 *         score: 4
 *         selfScore: 3
 *     ImportData:
 *       type: object
 *       required:
 *         - teamName
 *         - employees
 *         - groups
 *       properties:
 *         teamName:
 *           type: string
 *           description: Team Name
 *         teamDescription:
 *           type: string
 *           description: Team Description
 *         teamPassword:
 *           type: string
 *           description: Team Password
 *         exportDate:
 *           type: string
 *           format: date-time
 *           description: Export Date
 *         employees:
 *           type: array
 *           description: Employees List
 *           items:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - position
 *             properties:
 *               name:
 *                 type: string
 *                 description: Employee Name
 *               email:
 *                 type: string
 *                 description: Employee Email
 *               position:
 *                 type: string
 *                 description: Employee Position
 *               password:
 *                 type: string
 *                 description: Unique UUID password for the employee
 *                 required: false
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - skillId
 *                     - score
 *                   properties:
 *                     skillId:
 *                       type: integer
 *                       description: Skill ID
 *                     score:
 *                       type: number
 *                       description: Skill Score
 *                     selfScore:
 *                       type: number
 *                       description: Employee Self-Assessment Score
 *         groups:
 *           type: array
 *           description: Skill Groups
 *           items:
 *             type: object
 *             required:
 *               - id
 *               - name
 *               - skills
 *             properties:
 *               id:
 *                 type: integer
 *                 description: Group ID
 *               name:
 *                 type: string
 *                 description: Group Name
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - id
 *                     - name
 *                   properties:
 *                     id:
 *                       type: integer
 *                       description: Skill ID
 *                     name:
 *                       type: string
 *                       description: Skill Name
 *                     description:
 *                       type: string
 *                       description: Skill Description
 *     TeamLoginRequest:
 *       type: object
 *       required:
 *         - teamId
 *         - password
 *       properties:
 *         teamId:
 *           type: integer
 *           description: Team ID
 *           example: 1
 *         password:
 *           type: string
 *           description: Team Password
 *           example: "team123"
 *     TeamLoginResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Login success status
 *         message:
 *           type: string
 *           description: Success message
 *         token:
 *           type: string
 *           description: JWT authentication token
 *         team:
 *           type: object
 *           properties:
 *             id:
 *               type: integer
 *               description: Team ID
 *             name:
 *               type: string
 *               description: Team name
 *             description:
 *               type: string
 *               description: Team description
 *       example:
 *         success: true
 *         message: "Login successful"
 *         token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *         team:
 *           id: 1
 *           name: "Engineering Team"
 *           description: "Software development team"
 *     TeamLoginError:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Login success status (always false for errors)
 *         error:
 *           type: string
 *           description: Error message
 *       example:
 *         success: false
 *         error: "Invalid team ID or password"
 *     TeamRegisterRequest:
 *       type: object
 *       required:
 *         - teamName
 *         - password
 *       properties:
 *         teamName:
 *           type: string
 *           description: Team name (must be unique)
 *           minLength: 2
 *           example: "Engineering Team"
 *         password:
 *           type: string
 *           description: Team password
 *           minLength: 3
 *           example: "team123"
 *         description:
 *           type: string
 *           description: Team description (optional)
 *           example: "Software development team"
 *     TeamRegisterResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Registration success status
 *         message:
 *           type: string
 *           description: Success message
 *         team:
 *           type: object
 *           properties:
 *             id:
 *               type: integer
 *               description: Team ID
 *             name:
 *               type: string
 *               description: Team name
 *             description:
 *               type: string
 *               description: Team description
 *             exportDate:
 *               type: string
 *               format: date-time
 *               description: Registration date
 *       example:
 *         success: true
 *         message: "Team registered successfully"
 *         team:
 *           id: 2
 *           name: "Engineering Team"
 *           description: "Software development team"
 *           exportDate: "2024-12-31T10:00:00Z"
 *     TeamRegisterError:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           description: Registration success status (always false for errors)
 *         error:
 *           type: string
 *           description: Error message
 *       example:
 *         success: false
 *         error: "Team with this name already exists"
 */ 