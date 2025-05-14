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
      version: '1.0.1',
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
        },
      },
    },
    security: [
      {
        ApiKeyAuth: [],
      },
    ],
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
    customCss: '.swagger-ui .topbar { display: none } .swagger-ui .info .title { display: flex; flex-direction: column; } .swagger-ui .info .title:after { content: "Note: Don\'t forget to add API Key."; font-size: 14px; font-weight: normal; background: #f0f8ff; padding: 10px; margin: 10px 0; border-radius: 5px; border: 1px solid #add8e6; }',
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