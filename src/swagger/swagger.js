const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const { PORT } = require('../config/config');
const path = require('path');

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SkillHubDB API',
      version: '1.1.0',
      description: 'SkillHubDB API Documentation - Central SQLite database for Growth Skill Pro and Skill Spark',
      contact: {
        name: 'API Support',
        url: 'https://github.com/emredardagan/SkillHubDB',
      },
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: 'Local Development Server (localhost)'
      },
      {
        url: `/`,
        description: 'Relative Path (Use Browser URL)'
      }
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'API Key for basic authentication'
        },
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT Bearer token for authenticated endpoints'
        },
      },
      schemas: {
        SuperAdminTeamData: {
          type: 'object',
          properties: {
            teamId: {
              type: 'integer',
              description: 'Team ID'
            },
            teamName: {
              type: 'string',
              description: 'Team name'
            },
            teamDescription: {
              type: 'string',
              description: 'Team description'
            },
            teamPassword: {
              type: 'string',
              description: 'Team password (Super Admin only)'
            },
            exportDate: {
              type: 'string',
              description: 'Export date'
            },
            groups: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  name: { type: 'string' },
                  shortName: { type: 'string' },
                  hasAverage: { type: 'boolean' },
                  skills: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'integer' },
                        name: { type: 'string' },
                        description: { type: 'string' }
                      }
                    }
                  }
                }
              }
            },
            employees: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  name: { type: 'string' },
                  email: { type: 'string' },
                  position: { type: 'string' },
                  password: { 
                    type: 'string',
                    description: 'Employee password (Super Admin only)'
                  },
                  overallAverage: { type: 'number' },
                  groupAverages: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        groupName: { type: 'string' },
                        average: { type: 'number' }
                      }
                    }
                  },
                  skills: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'integer' },
                        skill: { type: 'string' },
                        description: { type: 'string' },
                        score: { type: 'number' },
                        managerScore: { 
                          type: 'number',
                          description: 'Manager score (Super Admin only)'
                        },
                        selfScore: { type: 'number' },
                        rating: { type: 'string' },
                        group: { type: 'string' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
  },
  apis: [
    path.join(__dirname, '../routes/employees.js'),
    path.join(__dirname, '../routes/teams.js'),
    path.join(__dirname, '../routes/data.js')
  ],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

const swaggerDocs = (app) => {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none } .swagger-ui .info .title { display: flex; flex-direction: column; } .swagger-ui .info .title:after { content: "Note: Most endpoints require both API Key (x-api-key header) and JWT Bearer token. Use /api/teams/login or /api/employee/login to get a JWT token, then click \'Authorize\' button to set both API Key and Bearer token. New: /api/admin/teamDetails/{teamId} for comprehensive team details (Super Admin)."; font-size: 14px; font-weight: normal; background: #f0f8ff; padding: 10px; margin: 10px 0; border-radius: 5px; border: 1px solid #add8e6; }',
    customSiteTitle: "SkillHubDB API Documentation",
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: "list",
      filter: true,
      withCredentials: false, // Use credentials for CORS
      defaultModelsExpandDepth: 1, // Default expansion depth for models
      defaultModelExpandDepth: 1,  // Default expansion depth for model schema
      showExtensions: true,        // Show Swagger extensions
      showCommonExtensions: true   // Show common extensions
    }
  }));

  // Home page - Redirect to Swagger
  app.get('/', (req, res) => {
    res.redirect('/api-docs');
  });
};

module.exports = { swaggerDocs, swaggerSpec }; 