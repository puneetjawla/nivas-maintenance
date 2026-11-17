# Verification

Checked on **17 November 2026** against application code **38c340d**.

## Automated checks

Maven verification passed with **9 tests, 0 failures, and 0 errors**.
GitHub Actions passed the same suite.

The committed tests use H2 and MockMvc. They cover authentication,
CSRF, role and ownership restrictions, request transitions, validation,
worker identity, notices, account creation, and startup readiness.

The readiness test verifies HTTP 503 before the application accepts
traffic and HTTP 200 afterward.

Reproduce the checks with JDK 21 and Maven:

```bash
cd backend
mvn clean verify
```

## Manual checks

The create-to-resolution workflow was verified with local Docker and
PostgreSQL 16, and separately on Render.

In the cloud application, a resident submitted `Cloud test 001`.
A manager assigned it, a worker completed it, and the resident confirmed
resolution. The resolved request remained after deploying code update
38c340d.

The public homepage and `/api/health` returned HTTP 200.
The health response reported `status: UP` and `demoAccounts: false`.

## Coverage limits

PostgreSQL and browser workflow checks were performed manually.
The committed automated suite uses H2 and does not automate a browser.

## Resident registration update

The update passed **19 automated tests**: the original nine tests plus
ten registration and approval tests. A separate PostgreSQL 16 migration
and HTTP check preserved the original V1 test data, made existing users
active, and verified signup, blocked pending/rejected login, manager
approval and permission boundaries. Frontend DOM interaction checks
covered validation, CSRF, pending messaging and approval controls.

Verify the deployed registration/approval workflow after publishing this
update. Full details are in [the registration guide](docs/REGISTRATION.md).
