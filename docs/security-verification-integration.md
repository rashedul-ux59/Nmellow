# Security & Verification integration

The Security & Verification settings UI depends only on `SecurityVerificationService` in
`src/security/service.ts`. The current `mockSecurityService` stores test state in
`localStorage`; it never sends email or SMS, changes an authentication credential,
registers an authenticator, uploads identity documents, or revokes a server session.

## Production adapter

Create a production implementation of `SecurityVerificationService` and inject it into
`SecurityVerificationPanel`. Keep provider credentials and provider calls on the server.
Every response should be private and non-cacheable, and every mutation should enforce the
authenticated account, CSRF/origin validation, rate limits, recent-auth requirements, and
audit logging.

Recommended endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/security/overview` | Recovery contacts, verification states, alert preferences, active sessions, and recent login history |
| `POST` | `/api/security/password/recovery` | Request a recovery challenge for an eligible email or phone |
| `PUT` | `/api/security/password` | Change password after current-password or recent-auth confirmation |
| `PUT` | `/api/security/recovery-contacts` | Update recovery email and phone, returning their verification states |
| `POST` | `/api/security/verifications` | Start email or phone verification |
| `POST` | `/api/security/verifications/:id/confirm` | Confirm a provider-issued verification code |
| `POST` | `/api/security/two-factor` | Begin authenticator or SMS enrollment |
| `POST` | `/api/security/two-factor/:id/confirm` | Confirm enrollment and return backup-code metadata |
| `DELETE` | `/api/security/two-factor` | Disable 2FA after recent authentication |
| `POST` | `/api/security/identity-verifications` | Begin identity-provider handoff; do not accept raw documents in this UI endpoint |
| `PUT` | `/api/security/alerts` | Persist login and suspicious-activity alert preferences |
| `GET` | `/api/security/sessions` | List active and recently revoked sessions |
| `DELETE` | `/api/security/sessions/:id` | Revoke one non-current session |
| `DELETE` | `/api/security/sessions?scope=others` | Revoke all sessions except the current session |
| `GET` | `/api/security/login-history` | Paginated security-event history |

## Shared schemas

The canonical client schemas live in `src/security/model.ts`:

- `SecurityOverview`
- `RecoveryContacts`
- `TwoFactorState`
- `VerificationState`
- `SecurityAlerts`
- `SecuritySession`
- `LoginHistoryEntry`
- `SecurityChallenge`
- `IdentitySubmission`

Production responses should preserve these shapes or map provider responses inside the
production adapter. Provider-specific IDs, secrets, authenticator seeds, raw backup codes,
identity documents, and access tokens must never be stored in client state or
`localStorage`.

## Integration boundaries

- **Authentication/password:** map recovery and password methods to the authentication
  provider. Require recent authentication for password and 2FA changes.
- **Email/SMS:** issue challenges server-side, store hashed/expiring codes, and return only
  masked destinations and challenge IDs.
- **2FA:** keep TOTP secrets and backup-code hashes server-side. Return backup codes once
  through a dedicated protected response if the product supports them.
- **Identity:** redirect or create an SDK session with the identity provider. The UI should
  receive only status, reference, timestamps, and remediation instructions.
- **Sessions:** derive sessions from server-side refresh-token/session records. Revocation
  must invalidate credentials before reporting success.
- **Alerts/history:** generate history from immutable audit events. Alert preferences should
  control real notification jobs, not only presentation.

Replace `mockSecurityService` in one composition point; no settings-page redesign should be
required.
