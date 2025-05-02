const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const app = express();
const PORT = process.env.PORT || 4005;
const HOST = '0.0.0.0'; // Tüm ağ arayüzlerinden gelen bağlantıları dinle

// Sabit API anahtarı (UUID)
const API_KEY = process.env.API_KEY || '38f48b70-9005-4718-b865-aeb5b94d7457';

// Swagger yapılandırması
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SkillHubDB API',
      version: '1.0.0',
      description: 'SkillHubDB API Dokümantasyonu - Beceri değerlendirme sistemi için merkezi SQLite veritabanı',
      contact: {
        name: 'API Desteği',
        url: 'https://github.com/emredardagan/SkillHubDB',
      },
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: 'Yerel Geliştirme Sunucusu (localhost)'
      },
      {
        url: `/`,
        description: 'Bağıl Yol (Tarayıcı URL\'sini kullanır)'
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
  apis: ['./server.js'], // API rotalarının bulunduğu dosyalar
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Middleware
// CORS Önbellek Kontrolü
app.use((req, res, next) => {
  // Tüm domainlere izin ver
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, x-api-key, Authorization');
  
  // Tarayıcı önbelleğini devre dışı bırak
  res.header('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.header('Pragma', 'no-cache');
  res.header('Expires', '0');
  
  // OPTIONS istekleri için hızlıca yanıt ver
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  
  next();
});

app.use(cors({
  origin: '*', // Tüm kaynaklara izin ver
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'x-api-key', 'Authorization', 'Origin', 'Accept', 'X-Requested-With'],
  credentials: false,
  preflightContinue: false,
  optionsSuccessStatus: 204,
  maxAge: 86400 // CORS önbellek süresi (24 saat)
}));
app.use(express.json());

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none } .swagger-ui .info .title { display: flex; flex-direction: column; } .swagger-ui .info .title:after { content: "Not: API Key eklemeyi unutmayın."; font-size: 14px; font-weight: normal; background: #f0f8ff; padding: 10px; margin: 10px 0; border-radius: 5px; border: 1px solid #add8e6; }',
  customSiteTitle: "SkillHubDB API Dokümantasyonu",
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    docExpansion: "list",
    filter: true,
    withCredentials: false // CORS için credentials kullanma
  }
}));

// Ana sayfa - doğrudan Swagger'a yönlendir
app.get('/', (req, res) => {
  res.redirect('/api-docs');
});

// API key middleware - Tüm API istekleri için kontrol
app.use('/api', (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey || apiKey !== API_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API key' });
  }
  
  next();
});

// Database setup
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    
    // Tüm tabloları oluştur
    createTables(db);
  }
});

// Yeni veritabanı şeması oluştur
function createTables(db) {
  // Takımlar tablosu
  db.run(`CREATE TABLE IF NOT EXISTS teams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  )`, (err) => {
    if (err) {
      console.error('Error creating teams table:', err.message);
    } else {
      console.log('teams table ready');
    }
  });

  // Çalışanlar tablosu
  db.run(`CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    team_id INTEGER,
    FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE CASCADE
  )`, (err) => {
    if (err) {
      console.error('Error creating employees table:', err.message);
    } else {
      console.log('employees table ready');
    }
  });

  // Beceri grupları tablosu
  db.run(`CREATE TABLE IF NOT EXISTS skill_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    has_average BOOLEAN NOT NULL DEFAULT 0
  )`, (err) => {
    if (err) {
      console.error('Error creating skill_groups table:', err.message);
    } else {
      console.log('skill_groups table ready');
    }
  });

  // Beceriler tablosu
  db.run(`CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    group_id INTEGER,
    FOREIGN KEY (group_id) REFERENCES skill_groups (id) ON DELETE SET NULL
  )`, (err) => {
    if (err) {
      console.error('Error creating skills table:', err.message);
    } else {
      console.log('skills table ready');
    }
  });

  // Çalışan becerileri tablosu (ilişki tablosu)
  db.run(`CREATE TABLE IF NOT EXISTS employee_skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    skill_id INTEGER NOT NULL,
    score INTEGER NOT NULL,
    FOREIGN KEY (employee_id) REFERENCES employees (id) ON DELETE CASCADE,
    FOREIGN KEY (skill_id) REFERENCES skills (id) ON DELETE CASCADE,
    UNIQUE(employee_id, skill_id)
  )`, (err) => {
    if (err) {
      console.error('Error creating employee_skills table:', err.message);
    } else {
      console.log('employee_skills table ready');
    }
  });
}

// API Endpoints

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
 *           description: Takım ID
 *         name:
 *           type: string
 *           description: Takım adı
 *       example:
 *         id: 1
 *         name: Yazılım Geliştirme Ekibi
 *     Employee:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Çalışan ID
 *         name:
 *           type: string
 *           description: Çalışan adı
 *         team_id:
 *           type: integer
 *           description: Takım ID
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
 *           description: Grup ID
 *         name:
 *           type: string
 *           description: Grup adı
 *         short_name:
 *           type: string
 *           description: Grup kısa adı
 *         has_average:
 *           type: boolean
 *           description: Grup ortalaması hesaplanacak mı?
 *       example:
 *         id: 1
 *         name: Programlama Dilleri
 *         short_name: Dil
 *         has_average: true
 *     Skill:
 *       type: object
 *       required:
 *         - name
 *       properties:
 *         id:
 *           type: integer
 *           description: Beceri ID
 *         name:
 *           type: string
 *           description: Beceri adı
 *         group_id:
 *           type: integer
 *           description: Grup ID
 *       example:
 *         id: 1
 *         name: JavaScript
 *         group_id: 1
 *     EmployeeSkill:
 *       type: object
 *       properties:
 *         skill_name:
 *           type: string
 *           description: Beceri adı
 *         group_name:
 *           type: string
 *           description: Grup adı
 *         score:
 *           type: integer
 *           description: Beceri puanı (1-5)
 *       example:
 *         skill_name: JavaScript
 *         group_name: Programlama Dilleri
 *         score: 4
 *     ImportData:
 *       type: object
 *       required:
 *         - teamName
 *         - employees
 *         - groups
 *       properties:
 *         teamName:
 *           type: string
 *           description: Takım adı
 *         employees:
 *           type: array
 *           description: Çalışanlar listesi
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               skills:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     skill:
 *                       type: string
 *                     score:
 *                       type: integer
 *                     group:
 *                       type: string
 *         groups:
 *           type: array
 *           description: Beceri grupları
 *           items:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               shortName:
 *                 type: string
 *               hasAverage:
 *                 type: boolean
 */

/**
 * @swagger
 * tags:
 *   name: Teams
 *   description: Takımlarla ilgili API'ler
 */

/**
 * @swagger
 * /api/teams:
 *   get:
 *     summary: Tüm takımları listeler
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Takımların listesi
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 teams:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Team'
 *       401:
 *         description: Yetkisiz erişim
 *       500:
 *         description: Sunucu hatası
 */
app.get('/api/teams', (req, res) => {
  db.all('SELECT * FROM teams', (err, teams) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ teams });
  });
});

/**
 * @swagger
 * /api/teams/{teamId}/employees:
 *   get:
 *     summary: Bir takımın tüm çalışanlarını getirir
 *     tags: [Teams]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: teamId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Takım ID
 *     responses:
 *       200:
 *         description: Çalışanların listesi
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 employees:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Employee'
 *       401:
 *         description: Yetkisiz erişim
 *       500:
 *         description: Sunucu hatası
 */
app.get('/api/teams/:teamId/employees', (req, res) => {
  const { teamId } = req.params;
  
  db.all('SELECT * FROM employees WHERE team_id = ?', [teamId], (err, employees) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ employees });
  });
});

/**
 * @swagger
 * tags:
 *   name: Employees
 *   description: Çalışanlarla ilgili API'ler
 */

/**
 * @swagger
 * /api/employees/{employeeId}/skills:
 *   get:
 *     summary: Bir çalışanın tüm becerilerini getirir
 *     tags: [Employees]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: path
 *         name: employeeId
 *         schema:
 *           type: integer
 *         required: true
 *         description: Çalışan ID
 *     responses:
 *       200:
 *         description: Becerilerin listesi
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 skills:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/EmployeeSkill'
 *       401:
 *         description: Yetkisiz erişim
 *       500:
 *         description: Sunucu hatası
 */
app.get('/api/employees/:employeeId/skills', (req, res) => {
  const { employeeId } = req.params;
  
  const sql = `
    SELECT 
      s.name as skill_name,
      sg.name as group_name,
      es.score
    FROM 
      employee_skills es
    JOIN 
      skills s ON es.skill_id = s.id
    JOIN 
      skill_groups sg ON s.group_id = sg.id
    WHERE 
      es.employee_id = ?
  `;
  
  db.all(sql, [employeeId], (err, skills) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ skills });
  });
});

/**
 * @swagger
 * tags:
 *   name: Data
 *   description: Veri yükleme API'leri
 */

/**
 * @swagger
 * /api/import-data:
 *   post:
 *     summary: JSON verilerini içe aktarır
 *     tags: [Data]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ImportData'
 *     responses:
 *       200:
 *         description: Veriler başarıyla içe aktarıldı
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
 *       400:
 *         description: Geçersiz veri formatı
 *       401:
 *         description: Yetkisiz erişim
 *       500:
 *         description: Sunucu hatası
 */
app.post('/api/import-data', (req, res) => {
  const data = req.body;
  
  if (!data || !data.teamName || !data.employees || !data.groups) {
    return res.status(400).json({ error: 'Invalid data format' });
  }

  // Verileri işle ve veritabanına ekle
  importData(data)
    .then(() => {
      res.json({ 
        message: 'Data imported successfully',
        teamName: data.teamName,
        employeeCount: data.employees.length,
        groupCount: data.groups.length
      });
    })
    .catch(err => {
      res.status(500).json({ error: err.message });
    });
});

// Veri import fonksiyonu
async function importData(data) {
  return new Promise((resolve, reject) => {
    // Transaction başlat
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      try {
        // 1. Takım ekle
        db.run('INSERT OR IGNORE INTO teams (name) VALUES (?)', [data.teamName], function(err) {
          if (err) {
            throw err;
          }

          const teamId = this.lastID;

          // 2. Grupları ekle
          const groupPromises = data.groups.map(group => {
            return new Promise((resolveGroup, rejectGroup) => {
              db.run(
                'INSERT OR IGNORE INTO skill_groups (name, short_name, has_average) VALUES (?, ?, ?)',
                [group.name, group.shortName, group.hasAverage ? 1 : 0],
                function(err) {
                  if (err) {
                    rejectGroup(err);
                    return;
                  }
                  resolveGroup({ 
                    id: this.lastID,
                    name: group.name 
                  });
                }
              );
            });
          });

          Promise.all(groupPromises)
            .then(groups => {
              // Grup adı -> grup ID eşleştirmesi
              const groupMap = groups.reduce((map, group) => {
                map[group.name] = group.id;
                return map;
              }, {});

              // 3. Çalışanları ve becerilerini ekle
              const employeePromises = data.employees.map(employee => {
                return new Promise((resolveEmployee, rejectEmployee) => {
                  // Çalışanı ekle
                  db.run(
                    'INSERT INTO employees (name, team_id) VALUES (?, ?)',
                    [employee.name, teamId],
                    function(err) {
                      if (err) {
                        rejectEmployee(err);
                        return;
                      }

                      const employeeId = this.lastID;

                      // Beceriler için tüm vaatler
                      const skillPromises = employee.skills.map(skillData => {
                        return new Promise((resolveSkill, rejectSkill) => {
                          // Beceri grubunu bul
                          const groupId = groupMap[skillData.group];
                          
                          if (!groupId) {
                            resolveSkill(); // Grup bulunamadı, atla
                            return;
                          }

                          // Beceriyi ekle veya var olanı bul
                          db.get(
                            'SELECT id FROM skills WHERE name = ? AND group_id = ?',
                            [skillData.skill, groupId],
                            (err, skill) => {
                              if (err) {
                                rejectSkill(err);
                                return;
                              }

                              if (skill) {
                                // Beceri zaten var, puanı ekle
                                addEmployeeSkill(employeeId, skill.id, skillData.score)
                                  .then(resolveSkill)
                                  .catch(rejectSkill);
                              } else {
                                // Yeni beceri ekle
                                db.run(
                                  'INSERT INTO skills (name, group_id) VALUES (?, ?)',
                                  [skillData.skill, groupId],
                                  function(err) {
                                    if (err) {
                                      rejectSkill(err);
                                      return;
                                    }

                                    const skillId = this.lastID;
                                    
                                    // Çalışan-beceri ilişkisini ekle
                                    addEmployeeSkill(employeeId, skillId, skillData.score)
                                      .then(resolveSkill)
                                      .catch(rejectSkill);
                                  }
                                );
                              }
                            }
                          );
                        });
                      });

                      Promise.all(skillPromises)
                        .then(() => resolveEmployee())
                        .catch(rejectEmployee);
                    }
                  );
                });
              });

              Promise.all(employeePromises)
                .then(() => {
                  db.run('COMMIT', err => {
                    if (err) {
                      reject(err);
                    } else {
                      resolve();
                    }
                  });
                })
                .catch(err => {
                  db.run('ROLLBACK');
                  reject(err);
                });
            })
            .catch(err => {
              db.run('ROLLBACK');
              reject(err);
            });
        });
      } catch (err) {
        db.run('ROLLBACK');
        reject(err);
      }
    });
  });
}

// Çalışan beceri ekle yardımcı fonksiyonu
function addEmployeeSkill(employeeId, skillId, score) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT OR REPLACE INTO employee_skills (employee_id, skill_id, score) VALUES (?, ?, ?)',
      [employeeId, skillId, score],
      err => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
}

// Process kapanma olaylarını yakala
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  closeServer();
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  closeServer();
});

// Sunucuyu temiz bir şekilde kapat
function closeServer() {
  db.close(err => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed');
    }
    
    // Sunucuyu kapat
    server.close(() => {
      console.log('HTTP server closed');
      process.exit(0);
    });
  });
}

// Start the server
const server = app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
  console.log(`API Key: ${API_KEY}`);
  console.log(`API Dokümantasyonu (lokal): http://localhost:${PORT}/api-docs`);
  console.log(`API Dokümantasyonu (ağ): http://<sunucu-ip>:${PORT}/api-docs`);
}); 