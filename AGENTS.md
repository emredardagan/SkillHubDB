# AGENTS.md

## Cursor Cloud specific instructions

SkillHubDB is a Node.js + Express REST API (Swagger-documented) backed by PostgreSQL. It is the shared backend for the Growth Skill Pro / Skill Spark apps.

### Running PostgreSQL (required)
PostgreSQL is a system dependency and is NOT installed by the update script. The server expects Postgres on `localhost:5432` with user `postgres` / password `Dpxn.25`. Start it and ensure the credentials exist:

```bash
sudo pg_ctlcluster 16 main start
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'Dpxn.25';"
```

### Running the API
- `npm run dev` (nodemon) starts the server. On boot it connects to Postgres, auto-creates all tables, and seeds a default `System Admin` team.
- Non-obvious port: there is no `dotenv` loader, so the committed `.env` / `env.example` is NOT read automatically. The effective config comes from `src/config/config.js` defaults — the server listens on **port 4005** (not the `4004` in `env.example`) and uses DB name `postgres`. To honor `.env` values, export them in the shell or use `node --env-file=.env src/app.js`.
- Auth: most `/api` routes need header `x-api-key: 38f48b70-9005-4718-b865-aeb5b94d7457`. Write routes additionally need a JWT obtained from `POST /api/teams/login`. `GET /api/teams` is public.
- Swagger UI: `http://localhost:4005/api-docs`.
- Quick smoke test (register + login):
  ```bash
  curl -s -X POST localhost:4005/api/teams/register -H 'Content-Type: application/json' \
    -H 'x-api-key: 38f48b70-9005-4718-b865-aeb5b94d7457' \
    -d '{"teamName":"Demo","password":"demo123"}'
  ```
