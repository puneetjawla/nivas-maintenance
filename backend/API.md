# Nivas REST API

The Spring Boot server serves the UI and API from the same origin. Authentication uses a server-side HTTP session; no password or bearer token needs to be stored by the browser.

## Sign in

1. `GET /api/csrf` returns `{ "token": "...", "headerName": "X-CSRF-TOKEN" }` and establishes the session cookie.
2. `POST /api/auth/login` with `application/x-www-form-urlencoded` body `username=<email>&password=<password>` and the returned CSRF header.
3. Fetch `/api/csrf` again after login: Spring rotates the token when authentication changes.
4. `GET /api/me` returns the signed-in user's public profile.
5. Include the CSRF header on every POST/PATCH request and preserve the same-origin session cookie.
6. `POST /api/auth/logout` with the CSRF header ends the session. Fetch a new CSRF token before the next sign-in.

The development profile seeds these accounts, all with password `NivasDemo123!`:

| Email | Role |
|---|---|
| manager@nivas.demo | Manager |
| resident@nivas.demo | Resident |
| worker@nivas.demo | Worker (plumbing) |
| suresh@nivas.demo | Worker (electrical) |
| meena@nivas.demo | Worker (cleaning) |
| imran@nivas.demo | Worker (carpentry) |

These demo accounts are never seeded with the `prod` profile.

## Resources

| Method and path | Behavior |
|---|---|
| `GET /api/health` | Public health response: `{"application":"nivas","status":"UP","demoAccounts":true}`; demoAccounts is false in production. |
| `GET /api/me` | Current user's ID, name, email, role, room, specialty, and initials. |
| `GET /api/requests` | Bare array. Managers see all, residents see their own, workers see their assigned requests. |
| `GET /api/requests/{id}` | One request with full activity history, subject to the same access rules. |
| `POST /api/requests` | Residents/managers create a request; returns 201 and the request. |
| `PATCH /api/requests/{id}` | Apply a workflow action or comment; returns the updated request. |
| `GET /api/workers` | Authenticated worker directory. |
| `GET /api/users` | Manager-only directory of all users. |
| `POST /api/users` | Manager-only onboarding; returns 201 and the public profile. |
| `GET /api/notices` | Announcements, newest first. |
| `POST /api/notices` | Manager-only announcement creation. |

Create request body:

```json
{
  "title": "Kitchen tap keeps dripping",
  "description": "The tap drips even when fully closed.",
  "category": "PLUMBING",
  "priority": "HIGH",
  "location": "B-204 · Kitchen"
}
```

`photo` is an optional PNG/JPEG/WebP base64 data URL, maximum decoded size 2 MB. The server checks both MIME type and image signature. Titles allow 150 characters, descriptions 4,000 and locations 100.

Categories: `PLUMBING`, `ELECTRICAL`, `CLEANING`, `CARPENTRY`, `OTHER`. Priorities: `LOW`, `MEDIUM`, `HIGH`.

Request responses contain `id`, `title`, `description`, `category`, `priority`, `status`, `location`, `residentId`, `residentName`, nullable `assigneeId`/`assigneeName`, `createdAt`, `updatedAt`, nullable `photo`, and a `history` array. Each history entry has `id`, `actorName`, `action`, `message`, and `createdAt`. Dates are ISO-8601 UTC instants.

## Workflow

| Action | Who can perform it | Required current state | Result |
|---|---|---|---|
| `ASSIGN` | Manager | `OPEN` or `ASSIGNED` | `ASSIGNED`; requires `assigneeId` of a worker. |
| `START` | Assigned worker | `ASSIGNED` | `IN_PROGRESS` |
| `COMPLETE` | Assigned worker | `IN_PROGRESS` | `AWAITING_CONFIRMATION` |
| `CONFIRM` | Original request creator | `AWAITING_CONFIRMATION` | `RESOLVED` |
| `REOPEN` | Original request creator | `AWAITING_CONFIRMATION` or `RESOLVED` | `OPEN`; clears assignment; requires a nonblank `comment`. |
| `COMMENT` | Anyone with access to the request | Any | Adds a nonblank `comment`; status stays the same. |

Example PATCH body: `{"action":"ASSIGN","assigneeId":3}`. Comments allow 2,000 characters. Status transitions and audit events run within one transaction; optimistic locking rejects conflicting updates.

New-user body: `name`, `email`, `password`, `role`, optional `room` and `specialty`. Passwords require 12–72 characters and at most 72 UTF-8 bytes; the server stores BCrypt hashes. Roles are `RESIDENT`, `WORKER`, `MANAGER`.

New-notice body: `title`, `body`, `tag`. The author and date come from the signed-in user and server clock.

## Error responses

Errors return a JSON `message` suitable for display. Common HTTP statuses: 400 for invalid input, 401 for missing/incorrect authentication, 403 for missing CSRF or unauthorized actions, 404 for an unknown request, and 409 for an invalid workflow transition, duplicate email, or concurrent update.

## Production configuration

Set `SPRING_PROFILES_ACTIVE=prod`, `DATABASE_URL=jdbc:postgresql://<host>:5432/nivas`, `DATABASE_USERNAME`, and `DATABASE_PASSWORD`. On the first startup against an empty database also set `NIVAS_MANAGER_EMAIL`, `NIVAS_MANAGER_PASSWORD`, and optionally `NIVAS_MANAGER_NAME`. The initial manager can onboard residents and workers using `POST /api/users`.

Production session cookies require HTTPS. Flyway applies the database schema; Hibernate validates it. Run only one application instance for this first version because HTTP sessions are held in process. Use a shared session store before scaling to multiple instances.
