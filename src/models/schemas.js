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
 */ 