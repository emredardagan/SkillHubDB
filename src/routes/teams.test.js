const request = require('supertest');
const { app, server } = require('../app'); // Import app and server
const { db, dbReadyPromise } = require('../config/db'); // Import dbReadyPromise

describe.skip('Teams API', () => { // Skipping all tests within this block
  let createdTeamId;

  beforeAll(async () => {
    // Set NODE_ENV to 'test'
    process.env.NODE_ENV = 'test';
    // Wait for the database to be ready
    await dbReadyPromise;
  });

  afterAll(done => {
    server.close(err => {
      if (err) {
        console.error('Error closing server during tests:', err);
        done.fail(err); // Make Jest aware of server closing error
        return;
      }
      console.log('Test server closed.');
      db.close(dbErr => {
        if (dbErr) {
          console.error('Error closing test DB:', dbErr.message);
          done.fail(dbErr); // Make Jest aware of DB closing error
          return;
        }
        console.log('Test DB closed.');
        done(); // Signal Jest that all async operations in afterAll are complete
      });
    });
  });

  // Test POST /api/teams
  describe('POST /api/teams', () => {
    it('should create a new team when name and password are provided', async () => {
      const response = await request(app)
        .post('/api/teams')
          .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
        .send({
          name: 'Test Team Alpha',
          password: 'password123',
          description: 'A team for testing POST'
        });
      expect(response.statusCode).toBe(201);
      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('name', 'Test Team Alpha');
      expect(response.body).toHaveProperty('description', 'A team for testing POST');
      expect(response.body).toHaveProperty('exportDate');
      expect(response.body).not.toHaveProperty('password');
      createdTeamId = response.body.id; // Save for later tests
    });

    it('should return 400 if password is not provided', async () => {
      const response = await request(app)
        .post('/api/teams')
        .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
        .send({ name: 'Test Team No Password' });
      expect(response.statusCode).toBe(400);
      expect(response.body).toHaveProperty('error', 'Name and password are required');
    });

    it('should return 400 if name is not provided', async () => {
      const response = await request(app)
        .post('/api/teams')
        .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
        .send({ password: 'password123' });
      expect(response.statusCode).toBe(400);
      // Assuming the error message might be the same or similar
      expect(response.body).toHaveProperty('error', 'Name and password are required');
    });
  });

  // Test GET /api/teams (after a team has been created)
  // describe('GET /api/teams', () => {
  //   it('should return a list of teams without passwords', async () => {
  //     // Create a team first if none guaranteed (or rely on previous test, though less isolated)
  //     if (!createdTeamId) {
  //        // Minimal creation for this test's purpose
  //       const teamRes = await request(app)
  //         .post('/api/teams')
  //         .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //         .send({ name: 'Test Team for GET', password: 'pw' });
  //       if (teamRes.statusCode !== 201) throw new Error('Setup for GET /api/teams failed');
  //     }

  //     const response = await request(app)
  //       .get('/api/teams')
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457');
  //     expect(response.statusCode).toBe(200);
  //     expect(response.body).toHaveProperty('teams');
  //     expect(Array.isArray(response.body.teams)).toBe(true);
  //     if (response.body.teams.length > 0) {
  //       response.body.teams.forEach(team => {
  //         expect(team).not.toHaveProperty('password');
  //         expect(team).toHaveProperty('id');
  //         expect(team).toHaveProperty('name');
  //       });
  //     }
  //   });
  // });

  // Test PUT /api/teams/:teamId
  // describe('PUT /api/teams/:teamId', () => {
  //   let teamToUpdateId;

  //   beforeEach(async () => {
  //     // Create a fresh team for each PUT test to ensure isolation
  //     const res = await request(app)
  //       .post('/api/teams')
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({ name: 'Team To Update', password: 'secure', description: 'Initial Desc' });
  //     expect(res.statusCode).toBe(201);
  //     teamToUpdateId = res.body.id;
  //   });

  //   it('should update team name and description', async () => {
  //     const response = await request(app)
  //       .put(`/api/teams/${teamToUpdateId}`)
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({ name: 'Updated Name', description: 'Updated Description' });
  //     expect(response.statusCode).toBe(200);
  //     expect(response.body).toHaveProperty('name', 'Updated Name');
  //     expect(response.body).toHaveProperty('description', 'Updated Description');
  //     expect(response.body).not.toHaveProperty('password');
  //   });

  //   it('should update only team name', async () => {
  //     const response = await request(app)
  //       .put(`/api/teams/${teamToUpdateId}`)
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({ name: 'Only Name Updated' });
  //     expect(response.statusCode).toBe(200);
  //     expect(response.body).toHaveProperty('name', 'Only Name Updated');
  //     expect(response.body).toHaveProperty('description'); // Should still have old description
  //     expect(response.body).not.toHaveProperty('password');
  //   });
    
  //   it('should ignore password if sent in update payload', async () => {
  //     const response = await request(app)
  //       .put(`/api/teams/${teamToUpdateId}`)
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({ name: 'Updated Name Again', password: 'newpasswordattempt' });
  //     expect(response.statusCode).toBe(200);
  //     expect(response.body).toHaveProperty('name', 'Updated Name Again');
  //     expect(response.body).not.toHaveProperty('password');
  //     // Ideally, you'd verify the password wasn't actually changed in DB,
  //     // but that's harder without a login or direct DB check here.
  //     // For now, ensuring API contract (no password in res) is key.
  //   });

  //   it('should return 400 if no update fields are provided', async () => {
  //     const response = await request(app)
  //       .put(`/api/teams/${teamToUpdateId}`)
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({});
  //     expect(response.statusCode).toBe(400);
  //     expect(response.body).toHaveProperty('error', 'No update fields provided (name or description).');
  //   });

  //   it('should return 404 if teamId does not exist', async () => {
  //     const nonExistentId = teamToUpdateId + 999;
  //     const response = await request(app)
  //       .put(`/api/teams/${nonExistentId}`)
  //       .set('x-api-key', '38f48b70-9005-4718-b865-aeb5b94d7457')
  //       .send({ name: 'Trying to update non-existent' });
  //     expect(response.statusCode).toBe(404);
  //   });
  // });
});
