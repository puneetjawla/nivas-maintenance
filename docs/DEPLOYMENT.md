# Deployment

## Local Docker and PostgreSQL

Start Docker Desktop. From the repository root:

```bash
cp -n .env.example .env
```

Fill in the database and initial-manager credentials in `.env`.
Single-quote values containing characters such as `$` or `#`.
Keep the populated `.env` file out of Git.

Create `compose.local.yaml` for local HTTP:

```yaml
services:
  app:
    environment:
      SERVER_SERVLET_SESSION_COOKIE_SECURE: "false"
```

Start both services:

```bash
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

Open http://localhost:8080. PostgreSQL uses the persistent
`postgres_data` volume. H2 and PostgreSQL are separate databases;
records are not migrated automatically.

## Render

Create PostgreSQL and a Docker web service in the same workspace
and region. Select branch `main`, leave Root Directory empty, and
use `./Dockerfile`.

Configure the web service:

| Variable | Value |
|---|---|
| SPRING_PROFILES_ACTIVE | prod |
| PORT | 10000 |
| DATABASE_URL | jdbc:postgresql://HOST:5432/DATABASE |
| DATABASE_USERNAME | Cloud database username |
| DATABASE_PASSWORD | Cloud database password |
| NIVAS_MANAGER_EMAIL | Initial manager email |
| NIVAS_MANAGER_PASSWORD | Initial manager password |
| NIVAS_MANAGER_NAME | Optional display name |
| SERVER_SERVLET_SESSION_COOKIE_SECURE | true |

Replace HOST and DATABASE with the values shown by Render.
Copy the hostname directly and supply username and password separately.

Render environment values should have no surrounding quotes.
The manager password requires at least 12 characters and at most
72 UTF-8 bytes.

Set Health Check Path to `/api/health` and Auto-Deploy to
**After CI Checks Pass**.

Bootstrap creates the first manager when the database is empty.
Changing bootstrap variables later does not reset an existing password.

Use one application instance because sessions are held in memory.
Application restarts require users to sign in again.

Render's Free PostgreSQL databases expire after 30 days. Check the
database expiry date and arrange backups or continued hosting.

[Render free-plan limits](https://render.com/docs/free)
