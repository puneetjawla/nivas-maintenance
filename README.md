# Nivas — care for the place you call home

Nivas is a single-property maintenance application for a PG or apartment building. Residents report issues, managers assign maintenance workers, workers record progress, and the resident confirms that the repair is complete or reopens the request.

The application includes a responsive dashboard, searchable requests, request history and comments, optional image attachments, a resident directory, worker information, and a notice board.

## Two ways to use the interface

**Spring Boot application:** the Java server serves the frontend and REST API from the same origin. Login uses a server session, BCrypt password hashes, and CSRF protection. Data is stored in H2 during development or PostgreSQL with the production profile. The role comes from the authenticated account; changing it in the browser cannot grant permissions.

**Static hosted demo (`dist/`):** a browser-only demonstration with seeded sample records and localStorage persistence. The role selector lets you explore the resident, manager, and worker experiences. Records are local to that browser and origin; they are not shared with other users. This demo does not run Java, authenticate accounts, or connect to a database. A JVM-capable host is required to deploy the Spring Boot application.

## Stack

| Part | Technology |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5.7, Maven |
| API and validation | Spring MVC, Jakarta Bean Validation |
| Security | Spring Security, session cookies, BCrypt, CSRF |
| Persistence | Spring Data JPA, Hibernate, Flyway |
| Development database | File-backed H2 in PostgreSQL compatibility mode |
| Production database | PostgreSQL; Compose uses PostgreSQL 16 |
| Frontend | HTML, CSS, and JavaScript; no Node build is required |
| Tests | JUnit 5, Spring Boot Test, MockMvc, Spring Security Test |

## Run locally

Install a **JDK 21** and **Maven 3.9+**. Confirm that `java -version`, `javac -version`, and `mvn -version` use Java 21.

From the project root:

```bash
cd backend
mvn spring-boot:run
```

Open <http://localhost:8080>. The default `dev` profile seeds sample data on the first startup. H2 stores data under `backend/data/` when the command is run from `backend`; subsequent starts retain the same records. To reset development data, stop the app and remove only that development `data/` directory, then restart.

The port can be changed with `PORT=9090 mvn spring-boot:run` on shells supporting environment-variable prefixes.

### Development accounts

All seeded accounts use the development-only password **`NivasDemo123!`**.

| Role | Email | Name |
| --- | --- | --- |
| Manager | `manager@nivas.demo` | Aarav Sharma |
| Resident | `resident@nivas.demo` | Priya Mehta, room B-204 |
| Worker — plumbing | `worker@nivas.demo` | Rajesh Kumar |
| Worker — electrical | `suresh@nivas.demo` | Suresh Patil |
| Worker — cleaning | `meena@nivas.demo` | Meena Devi |
| Worker — carpentry | `imran@nivas.demo` | Imran Ali |

Additional resident accounts are `rohan@nivas.demo`, `ananya@nivas.demo`, `kabir@nivas.demo`, and `fatima@nivas.demo`, using the same development password. Production does not create these accounts.

### Try a complete workflow

1. Sign in as the resident and submit a request, such as “Kitchen tap is leaking.” Add a location, category, priority, description, and optionally a JPEG, PNG, or WebP image of up to 2 MB.
2. Sign out and sign in as the manager. Open the request and assign Rajesh Kumar.
3. Sign in as `worker@nivas.demo`. Start the work and then mark it complete.
4. Sign in as the original resident. Confirm the repair, or reopen it with an explanation if the issue remains.
5. Review the request history. Each action and comment records the actor and time.

The state sequence is:

```text
OPEN → ASSIGNED → IN_PROGRESS → AWAITING_CONFIRMATION → RESOLVED
 ↑                                      │                │
 └──────── Resident reopens with a reason ┴────────────────┘
```

The server enforces each transition. Only managers assign workers; only the assigned worker starts or completes work; only the person who submitted the request confirms or reopens it. Residents see their own requests, workers see their assignments, and managers see all requests.

## Test and package

```bash
cd backend
mvn test
mvn package
java -jar target/nivas-maintenance-1.0.0.jar
```

The integration tests cover login, CSRF, role-scoped access, worker identity, the complete request lifecycle, invalid transitions, validation, image rejection, notices, and account creation. Tests use an isolated in-memory H2 database. GitHub Actions runs `mvn verify` and retains test reports and the executable JAR.

## REST API

All endpoints except health, CSRF, and login require a signed-in session. All mutating requests, including login and logout, require a CSRF token. Collections are returned as JSON arrays.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Public health response: `application=nivas`, `status=UP`, and whether development accounts are enabled |
| GET | `/api/csrf` | Obtain the token and its required header name |
| POST | `/api/auth/login` | Form fields `username` and `password` |
| POST | `/api/auth/logout` | End the session |
| GET | `/api/me` | Current user, role, and profile |
| GET | `/api/requests` | Requests visible to the current account |
| POST | `/api/requests` | Create a request as a resident or manager |
| GET | `/api/requests/{id}` | Request details and history, subject to access checks |
| PATCH | `/api/requests/{id}` | Perform an allowed workflow action or add a comment |
| GET | `/api/workers` | Maintenance worker directory |
| GET | `/api/users` | Full directory; manager only |
| POST | `/api/users` | Create an account; manager only | 
| GET | `/api/notices` | Read property notices |
| POST | `/api/notices` | Publish a notice; manager only |

Create-request JSON fields are `title`, `description`, `category`, `priority`, `location`, and optional `photo`. Categories are `PLUMBING`, `ELECTRICAL`, `CLEANING`, `CARPENTRY`, and `OTHER`; priorities are `LOW`, `MEDIUM`, and `HIGH`. `photo` is a supported image data URL.

PATCH accepts `action`, optional `assigneeId`, and optional `comment`. Actions are `ASSIGN`, `START`, `COMPLETE`, `CONFIRM`, `REOPEN`, and `COMMENT`. Assignment requires a worker ID; reopening and commenting require nonblank comment text. Invalid transitions return 409; unauthorized actions return 403.

### Example: login and submit a request with curl

This Bash example needs `curl` and `jq`. Use the development app at localhost. The cookie file keeps the same session throughout the calls.

```bash
NIVAS_BASE_URL=http://localhost:8080
NIVAS_COOKIE_FILE="$(mktemp)"

NIVAS_CSRF="$(curl -fsS -c "$NIVAS_COOKIE_FILE" "$NIVAS_BASE_URL/api/csrf")"
NIVAS_CSRF_HEADER="$(printf '%s' "$NIVAS_CSRF" | jq -r '.headerName')"
NIVAS_CSRF_TOKEN="$(printf '%s' "$NIVAS_CSRF" | jq -r '.token')"

curl -fsS -b "$NIVAS_COOKIE_FILE" -c "$NIVAS_COOKIE_FILE" \
  -H "$NIVAS_CSRF_HEADER: $NIVAS_CSRF_TOKEN" \
  --data-urlencode 'username=resident@nivas.demo' \
  --data-urlencode 'password=NivasDemo123!' \
  "$NIVAS_BASE_URL/api/auth/login"

# Login rotates the CSRF token; fetch a fresh one before changing data.
NIVAS_CSRF="$(curl -fsS -b "$NIVAS_COOKIE_FILE" -c "$NIVAS_COOKIE_FILE" "$NIVAS_BASE_URL/api/csrf")"
NIVAS_CSRF_HEADER="$(printf '%s' "$NIVAS_CSRF" | jq -r '.headerName')"
NIVAS_CSRF_TOKEN="$(printf '%s' "$NIVAS_CSRF" | jq -r '.token')"

curl -fsS -b "$NIVAS_COOKIE_FILE" "$NIVAS_BASE_URL/api/me"

curl -fsS -b "$NIVAS_COOKIE_FILE" \
  -H "$NIVAS_CSRF_HEADER: $NIVAS_CSRF_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Kitchen tap is leaking","description":"The tap keeps dripping after it is closed.","category":"PLUMBING","priority":"HIGH","location":"B-204 · Kitchen"}' \
  "$NIVAS_BASE_URL/api/requests"

curl -fsS -b "$NIVAS_COOKIE_FILE" \
  -H "$NIVAS_CSRF_HEADER: $NIVAS_CSRF_TOKEN" \
  -X POST "$NIVAS_BASE_URL/api/auth/logout"
rm "$NIVAS_COOKIE_FILE"
```

## Production with Docker Compose

Docker Engine with Compose is required. From the project root:

```bash
cp .env.example .env
# Edit .env and set unique PostgreSQL and manager passwords.
docker compose up --build -d
docker compose logs -f app
```

Compose fails early if required database or bootstrap values are empty. It starts PostgreSQL first, waits for database readiness, and then starts the Java app with the `prod` profile. PostgreSQL data is retained in the `postgres_data` named volume. No database port is published to the host.

The app binds to `127.0.0.1:8080` on the Docker host. Put an **HTTPS reverse proxy** in front of it, forwarding to that address and providing trusted `X-Forwarded-*` headers. Configure the proxy to replace client-supplied forwarding headers. Production session cookies are `Secure`; the production browser login must be accessed over HTTPS. Use the default development profile for a plain HTTP localhost walkthrough.

The multi-stage Dockerfile builds with Maven and JDK 21, then runs the executable JAR with a Java 21 JRE as an unprivileged user. Tests run separately in CI; the Docker image build skips rerunning them.

### Production environment variables

| Variable | Meaning |
| --- | --- |
| `SPRING_PROFILES_ACTIVE=prod` | Select PostgreSQL, secure cookies, and production bootstrap |
| `DATABASE_URL` | JDBC URL, for example `jdbc:postgresql://db:5432/nivas` |
| `DATABASE_USERNAME` | PostgreSQL account |
| `DATABASE_PASSWORD` | PostgreSQL password |
| `NIVAS_MANAGER_EMAIL` | First manager account on an empty database |
| `NIVAS_MANAGER_PASSWORD` | First manager password; at least 12 characters, at most 72 UTF-8 bytes |
| `NIVAS_MANAGER_NAME` | Optional display name; defaults to `Property Manager` |
| `PORT` | Optional HTTP listener port; defaults to `8080` |

Compose maps `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` from `.env` to both services. When deploying the JAR outside Compose, provide the `DATABASE_*` variables directly.

On an empty production database, valid bootstrap manager credentials are required or startup fails. Once users exist, bootstrap does not reset their passwords. There are no seeded production residents or workers. Managers can create accounts with `POST /api/users`; use a unique password of at least 12 characters, deliver it to the intended person through your own process, and use the matching role. Account self-registration, password-reset emails, and password-change screens are not implemented.

Flyway creates and versions the schema; Hibernate validates it on startup. Use PostgreSQL backups appropriate to your deployment. `docker compose down` retains the database volume; `docker compose down -v` deletes it.

## Project layout

```text
backend/
  pom.xml
  src/main/java/com/nivas/maintenance/  API, security, domain, workflow, bootstrap
  src/main/resources/
    application.yml                   Development defaults
    application-prod.yml              Production overrides
    db/migration/                     Flyway SQL migrations
    static/                           Frontend served by Spring Boot
  src/test/                           Integration tests and test configuration
dist/                                 Static browser-only demo assets
Dockerfile                            Multi-stage Java application image
compose.yaml                          Production-profile app and PostgreSQL
.env.example                          Required configuration template
.github/workflows/ci.yml               Build and integration-test workflow
```

## Current boundaries

- One property per application deployment; property branding and location are sample content.
- Worker assignment is performed manually by the manager.
- Notifications are in-app information. External email, SMS, and WhatsApp delivery are not implemented.
- Images are stored as validated data URLs in the database, up to 2 MB each. Object storage and image processing are not implemented.
- Sessions are stored in the running application instance. Multi-instance session sharing is not configured.
- No payments, rent collection, live chat, automatic worker dispatch, or government-system integration.
- Request search and filtering happen in the frontend after loading the account's visible requests; server-side pagination is not implemented.

The first release is intended to demonstrate the complete maintenance workflow. Validate the process with a real property manager and residents before adding features or onboarding a property.

## Rebuild the standalone demo

With Node.js 20 or newer installed, run from the project root:

```bash
node scripts/build-demo.mjs
```

This copies the shared frontend to `dist/` and explicitly selects demo mode. The Java frontend remains in API mode; a backend outage never silently switches real users to local sample data. Serve `dist/` through a static HTTP server to try the browser-local version.

See [VERIFICATION.md](VERIFICATION.md) for checks performed and current verification limits.
