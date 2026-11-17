# Nivas — PG Maintenance Tracker

Nivas tracks maintenance requests for a PG or apartment building.
Residents report problems, managers assign workers, and residents
confirm whether the repair is complete. Each request retains its
assignment, comments, and status history.

**[Open the live application](https://nivas-maintenance.onrender.com)**

Sign-in is required. Hosted accounts are created by the property
manager. The development credentials below are for local use.

## Workflow

```text
OPEN → ASSIGNED → IN_PROGRESS → AWAITING_CONFIRMATION → RESOLVED
```

Residents can reopen completed requests with a reason. The server
enforces permissions and valid transitions for each role.

## Features

- Maintenance requests with location, category, priority, and photos.
- Worker assignment and progress updates.
- Resident confirmation and reopening of repairs.
- Request history, comments, search, filters, and CSV export.
- Resident and worker directories, with manager-created accounts.
- A notice board for property announcements.

## Technology

| Area | Technology |
|---|---|
| Backend | Java 21, Spring Boot, Maven |
| Security | Spring Security, sessions, BCrypt, CSRF |
| Persistence | Spring Data JPA, Flyway, PostgreSQL |
| Local development | H2 |
| Frontend | HTML, CSS, JavaScript |
| Deployment | Docker, Render, GitHub Actions |

## Run locally

Requirements: JDK 21 and Maven 3.9 or newer.

From the repository root:

```bash
cd backend
mvn spring-boot:run
```

Open http://localhost:8080.

The development profile creates these sample accounts:

| Role | Email |
|---|---|
| Manager | manager@nivas.demo |
| Resident | resident@nivas.demo |
| Worker | worker@nivas.demo |

Local development password: `NivasDemo123!`

Production creates its initial manager from environment variables.
See the deployment guide for configuration.

## Tests

From the `backend` directory:

```bash
mvn clean verify
```

The nine integration tests cover authentication, CSRF, role and
ownership checks, validation, request transitions, and startup
readiness. GitHub Actions runs verification on pushes and pull requests.

The health endpoint returns HTTP 503 while startup is incomplete
and HTTP 200 once the application is ready.

## Scope

This version manages one property per deployment. Managers create
accounts; self-registration and password-reset screens are not included.
Sessions are held in one application instance. Images are stored in
the database and limited to 2 MB per attachment.

## Documentation

- [API reference](backend/API.md)
- [Deployment and configuration](docs/DEPLOYMENT.md)
- [Verification](VERIFICATION.md)
