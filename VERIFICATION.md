# Verification

Validated during implementation:

- Eight Spring Boot/MockMvc integration tests passed using an isolated H2 database.
- A packaged Java executable was exercised over real HTTP with session cookies and CSRF tokens. Checks covered all three roles, request creation, assignment, starting work, completion, resident confirmation, reopening with a reason, visibility restrictions, notices, history, and logout.
- Sixteen DOM interaction groups passed for the standalone demo, including the complete workflow, search/filter/sort, notices, user creation, escaping, and role checks.
- Seven additional DOM checks verified frontend API payloads and login behavior against a mocked API, including CSRF and the absence of fallback to demo data when the API is unavailable.
- JavaScript syntax and Docker Compose configuration passed validation.

Limits:

- Visual/browser QA was unavailable in this environment; DOM interaction checks do not validate rendered layout.
- Docker images were not built and the PostgreSQL production profile was not exercised against a live database. Integration and live HTTP checks used H2.
- The hosted preview is explicitly a browser-local demonstration. It does not host the Java service or share records between browsers.

Run `cd backend && mvn verify` to repeat the committed backend tests. Use `node scripts/build-demo.mjs` to regenerate the demo from the Java application's shared frontend files.
