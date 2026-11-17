# Resident registration and approval

Residents can request an account from the sign-in page using **Register as a resident**. They provide their name, email, room, password and password confirmation. Passwords require 12–72 characters and at most 72 UTF-8 bytes.

A public registration always creates a `RESIDENT` account in `PENDING` state. It does not sign the person in. The manager reviews requests on **Residents**, where pending accounts have **Approve** and **Reject** controls.

- **Approve** makes the resident `ACTIVE` and enables sign-in.
- **Reject** makes the account `REJECTED` and keeps sign-in blocked.
- A manager can reconsider a rejected resident by approving that account later.
- Managers and workers are still created through manager-controlled onboarding.

The pending-account workflow does not verify email ownership or send email notifications. Approval is a manual manager decision. Registrants are told to sign in after their manager approves them.

## Existing data

Flyway migration `V2__resident_account_approval.sql` adds the account-status column and makes existing accounts `ACTIVE`. It does not change the V1 migration or replace existing users, requests, comments or notices. Accounts created directly by a manager are also active immediately.

## API

`POST /api/auth/register` accepts `name`, `email`, `password` and `room`. It requires a CSRF token and returns HTTP 201 with a pending-approval message. Role and account status are set by the server.

`PATCH /api/users/{id}/approval` accepts `{"decision":"APPROVE"}` or `{"decision":"REJECT"}`. It requires an authenticated manager and a CSRF token. The target must be a resident. Invalid transitions return HTTP 409.

## Verification

- Nineteen automated tests passed, including the original nine tests and ten registration/approval tests.
- Frontend interaction checks covered signup validation, password confirmation, CSRF, duplicate-email handling, pending messaging, approval controls and escaping.
- A PostgreSQL 16 migration test preserved the original V1 dataset and exercised registration, blocked pending/rejected login, manager approval, successful approved login, rejection and permission checks over HTTP.

The public deployment still needs the new signup/approval workflow checked after this update is pushed and deployed.
