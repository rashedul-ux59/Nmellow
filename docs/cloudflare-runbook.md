# nmellow Cloudflare staging and cutover

This is an operator runbook, not a deployment record. Make still serves the
existing Next.js app; Payload still owns its existing records. The new Worker
is isolated. The opted-in account and profile entry is for controlled staging
acceptance only, not a change to the default sign-in or the social app. Do not
replace Make/Payload storage with these bindings, change the managed `/admin`
configuration, or route production traffic to staging.
See [the migration audit](cloudflare-audit.md) for the data ownership map.

## 1. Verify locally

From the repository root, using the project Node and pnpm versions:

```sh
pnpm install --frozen-lockfile
pnpm --filter @nmellow/social-worker check
pnpm --filter @nmellow/social-worker test
```

The test command builds the real Worker bundle without publishing, applies the
SQL migrations to disposable Miniflare D1, and runs the Worker under workerd.
The Turnstile and Resend responses are test fixtures, not credentials or
delivery evidence. Cloudflare Images is emulated locally. Messaging tests use
the real D1 statements and WebSocket hibernation handler in workerd; they
exercise concurrent retries, per-viewer history, access revocation and stream
failure. The staging account client tests call the same bundle with a test
cookie jar. They cover registration, recovery, password rotation, session
revocation, and failure without demo auth. The profile client tests use the
local Worker to create and edit profiles, persist active selection across
independent sessions, reject stale account contexts and foreign ownership,
and update private R2 media. Neither the dry-run nor the tests deploy anything
or verify a real browser's cookies, widget, image rendering, or email delivery.

## 2. Provision isolated staging resources

Use a Cloudflare account with Workers, D1, R2, Images, and Turnstile available
and access to the DNS zone for the **staging frontend hostname**. Put the
current frontend build on that staging hostname without changing production.
Verify it serves via a proxied DNS record and valid HTTPS before attaching the
Worker. Confirm the frontend host supports this setup.
If it doesn't, stop: do not loosen origin checks, expose a public proxy, or
route the entire frontend hostname to the Worker.

Run these commands from the repository root as an authorized operator.
Confirm the account in `whoami` before creating resources. CI should use
scoped automation credentials stored in its secret store.

```sh
pnpm --filter @nmellow/social-worker exec wrangler login
pnpm --filter @nmellow/social-worker exec wrangler whoami
pnpm --filter @nmellow/social-worker exec wrangler d1 create nmellow-social-staging
pnpm --filter @nmellow/social-worker exec wrangler r2 bucket create nmellow-media-staging
cp -n cloudflare/wrangler.example.jsonc cloudflare/wrangler.local.jsonc
```

In the ignored `cloudflare/wrangler.local.jsonc`, set:

| Config | Staging value |
| --- | --- |
| `name`, `account_id` | A staging-only Worker name, e.g. `nmellow-social-staging`; the intended account ID if you have several accounts. |
| `vars.APP_ORIGIN` | Exact HTTPS staging frontend origin, e.g. `https://staging.your-domain.tld`, without a trailing slash or path. |
| `vars.EMAIL_FROM` | A sender at your verified Resend domain, e.g. `nmellow <accounts@notify.your-domain.tld>`. |
| `vars.STAGING_TURNSTILE_SITE_KEY` | The **public** site key of the staging widget. Set this only in the isolated staging config to enable the account entry; leave it absent from production. |
| `d1_databases[0]` | Keep binding `DB` and `migrations_dir: "migrations"`; use the new database's exact name and real UUID. Never use the all-zero example UUID or an existing app database. |
| `r2_buckets[0]` | Keep binding `MEDIA`; use the exact name of the newly created private bucket. |
| `images` | Keep binding `IMAGES`. Enable Cloudflare Images transformations and review usage limits and pricing. |
| `durable_objects`, `migrations` | Keep binding `MEMBER_STREAM` and SQLite class `MemberStream`. The first deploy registers it via `member-stream-v1`; don't rename the binding or remove the migration tag from subsequent configs. No separate namespace-creation command is needed. |
| `ratelimits` | Keep `AUTH_RATE`, `WRITE_RATE`, `UPLOAD_RATE`, and `LIVE_RATE` with numeric namespace IDs isolated from other environments. Limits are per Cloudflare location; D1 also enforces auth budgets. |
| `triggers.crons` | Keep the cleanup schedule; alert on failures and growing backlog. |

In R2 → staging bucket → Settings, leave **Public Development URL** and
**Custom Domains** disabled. Serve images only via the authorized Worker
handler; don't publish object URLs or credentials. Keep D1 read replication
off for this slice: sessions, authorization and blocks must not use stale
reads. Don't cache `/api/social/v1/*` in an edge rule or service worker.
There is intentionally no KV binding.

## 3. Configure providers and deploy staging

1. **Turnstile:** Cloudflare → Turnstile → Add widget. Allow only the actual
   staging frontend hostname; use separate staging and production widgets.
   Select a **Managed** widget. Set its **public** site key as
   `vars.STAGING_TURNSTILE_SITE_KEY` and its **secret key** as
   `TURNSTILE_SECRET_KEY` on the Worker. Do not place the secret in `vars`.
   The staging UI loads Turnstile's official script and uses a fresh token
   with the exact action per request:
   `email_start`, `email_complete`, `password_login`, `recovery_start`,
   or `recovery_complete`. The Worker checks Siteverify success, hostname,
   and action.
2. **Resend:** Domains → Add domain. Choose a sending domain or subdomain you
   control, add the displayed DNS records, and wait for verification. API Keys
   → Create API Key → **Sending access** scoped to that verified domain. Save
   the credential as `RESEND_API_KEY` on the Worker, and use a sender on the
   verified domain. Configure bounce/complaint monitoring and usage/spending
   alerts before inviting users. API acceptance is not mailbox delivery.
3. **Better Auth:** Generate at least 32 bytes of cryptographically random
   material in a password manager or secret store; encode as random base64url
   text. Set `BETTER_AUTH_SECRET`. Use a different production secret. Rotation
   can invalidate cookies, outstanding codes, and rate-limit keys.

Don't paste secrets in chat, commit them, or expose them through browser
configuration. Use Wrangler's interactive secret prompt or the Cloudflare
Worker secret settings. These credentials do not belong in Make.

Start with `routes` absent, `workers_dev: false`, and `preview_urls: false`.
Confirm the account and database UUID again. The following apply migrations
to the new **staging D1 database only** and upload a Worker with no ingress:

```sh
pnpm --filter @nmellow/social-worker exec wrangler d1 migrations list DB --remote --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler d1 migrations apply DB --remote --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler d1 migrations list DB --remote --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler deploy --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler secret put BETTER_AUTH_SECRET --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler secret put TURNSTILE_SECRET_KEY --config wrangler.local.jsonc
pnpm --filter @nmellow/social-worker exec wrangler secret put RESEND_API_KEY --config wrangler.local.jsonc
```

Once resources, migrations and secrets are verified, add a Worker **route**,
not a Worker Custom Domain. Replace both example names:

```jsonc
"routes": [
  { "pattern": "staging.your-domain.tld/api/social/v1/*", "zone_name": "your-domain.tld" }
]
```

Deploy the updated staging config with the same deploy command. Confirm no
overlapping route: only `/api/social/v1/*` goes to the Worker. `/`, `/admin`,
the existing `/api/*`, and public CMS pages remain with the frontend origin.
If the staging origin sets a content security policy, use Cloudflare's
[Turnstile CSP guidance](https://developers.cloudflare.com/turnstile/reference/content-security-policy/)
for the official challenge script and frame. Do not proxy or self-host it.

## 4. Staging acceptance

- Without cookies, `GET $STAGING_ORIGIN/api/social/v1/auth/session` should
  return `200 {"account":null}` and `Cache-Control: private, no-store`. A POST
  without the correct `Origin` must return `403`; internal library auth paths
  must return `404`. Confirm existing frontend and admin routes still work.
- Confirm `GET $STAGING_ORIGIN/api/social/v1/auth/staging` returns
  `200 {"siteKey":"<public widget key>","account":null}` without cookies, or
  `404` when the staging key is unset. `/?social=staging` is an explicit client
  entry, not an authorization control: open it in a top-level tab **on the
  configured staging origin**. The default `/` and the CMS routes do not
  switch modes. When routing or configuration is missing, the staging page
  must show an unavailable state with no credential form and no demo fallback.
- Use controlled test mailboxes and unique staging passwords. From the
  staging entry, receive an actual code, verify it, and confirm the assigned
  `NM-` ID in **Security & Verification**. Check that the app session is a
  secure, HttpOnly, same-site cookie scoped to `/api/social/v1`. Try invalid,
  used and expired codes. Use the
  freshly verified session to set a password, sign out, and sign back in.
  With two separate browsers, verify active session listing, targeted
  revocation, other-session revocation, the five-minute reauth requirement,
  and password change: it requires the current password, replaces the
  current cookie, and invalidates the previous sessions. Confirm only the
  new password signs in. Check actual recovery mail and session revocation;
  recovery for an unknown address must not create an account. Delete only a
  disposable staging account and verify that the old session stops working
  and that the ID is not recycled. Confirm app login and logout do not
  change Payload Admin access or read legacy app sessions.
- In **Your profiles**, verify a new account starts empty, then create a
  Personal, a Creator and two Business profiles. Verify case-insensitive
  username conflicts and the one-per-account Personal/Creator limits.
  Confirm a profile ID, username, display name, and the permanent member ID
  are distinct concepts: editing a handle or name does not change either ID.
  Switch to a Business profile, reload, then sign in with the same account in
  a separate browser. Verify both see the same active selection
  (`PUT /api/social/v1/me/active-profile`, read through
  `GET /api/social/v1/me/profiles`). Fresh databases and upgrades need migration
  `0006_active_profile.sql`. Deleting a disposable active Business or Creator
  profile must not delete the account; if no selection remains, the Worker
  picks an owned Personal first, then Creator, then earliest Business. A
  Personal profile is only removed with the account.
- From the staging editor, save a bio, link and visibility change; reload
  before verifying them. Confirm new profiles are private, public profiles
  can be excluded from search, and private views are denied to another
  browser account. Upload, replace and remove a photo and a cover. Confirm
  the displayed images have nonzero natural dimensions before and after
  replacement. Image changes save independently of profile fields. No
  Payload originals, crop parameters, or custom audiences are migrated by
  these controls. Change the signed-in account in another tab; the old tab
  must not write to the newly authenticated account. Missing or malformed
  Worker responses must not populate a local profile list.
- With two accounts, verify case-insensitive username uniqueness, privacy
  and discoverability, follows, and blocks across all their profiles. Check
  that appearance persists across browser sessions. Upload actual JPEG, PNG
  and WebP fixtures, including rejection of invalid or oversized images.
  Verify unauthorized media requests return `404`, no public bucket URL exists,
  and the cron retires replaced and deleted objects.
- From **Your profiles → People**, search by username and display name. Check
  that a public, discoverable peer appears but private, hidden, and blocked
  profiles do not. Follow the peer, reload, and verify **Following** for the
  selected profile and **Followers** for the other account. Switching
  identities changes follow lists, not account connections. Send, cancel,
  decline, accept, and remove requests using separate sessions; reload each
  side and compare the three connection lists. If the recipient accepts while
  the sender still sees **Cancel request**, that stale action must not remove
  the accepted connection. Change accounts in another tab and verify stale
  People reads and writes cannot adopt the new account. Existing connections
  without a public profile show only the member ID, never private details.
- With a third account as an outsider, publish representative content in each
  feed format. Check that a pending connection or follow does not grant
  Connections access. Accept a connection, then block from an alternate
  profile. Check result lists, search, detail, replies, ballots, event
  responses and image URLs against each state. Verify duplicate votes do not
  count twice, and that fundraiser drafts cannot be published or paid.
- Test a DM request from a stranger: only the recipient can accept or decline,
  only the sender can cancel, and neither can send before acceptance.
  Declined or cancelled pairs do not reopen automatically. Initiation
  settings apply to new threads, not existing accepted conversations; use an
  account block to immediately remove access in both directions. The test
  accounts should verify current blocks on history, images, presence and
  notification reads. When settings allow it, retry the same message
  `requestId`; it must produce one message and at most one notification.
  Verify mute, notification preferences, marking read, bilateral read
  receipts, and that clearing a history on one account neither clears the
  peer's copy nor sends a receipt. Compare results after disconnect/reconnect.
- Connect `wss://<staging-frontend-host>/api/social/v1/realtime` from the
  actual staging browser using its session cookie and app `Origin`; never
  use a session token in the URL. Verify status `101`, a rejected anonymous
  or cross-origin attempt, and the `ping`/`pong` heartbeat (send `ping` at
  about 25 seconds; a connection is no longer live after 65 seconds without
  a heartbeat). The stream supplies only `{"type":"sync"}`. The client
  must refetch authorized data on connection, hints, and reconnect, and
  continue to load from D1 over HTTPS if the socket is down. Verify no
  presence without both users opting in and an active unblocked thread.
  Logout, expiry or revocation must stop fanout and presence at the next
  authorization check. Check that message sends work without a live socket.
- Verify separate social moderation using the controlled staging grants below.
  File an actual test report and upload evidence. As an unrelated member
  confirm `404` for its details and evidence. Verify a reviewer cannot remove
  or restore content, a moderator can, and that decisions are audited.
  Removed content must not appear in public search or at its share URL.
  Age or revoke the staff session, then remove the grant and verify access
  stays off after signing in again.
- Exercise malformed input, origin mismatch, throttling and provider
  rejection/outage with usable UI errors. Configure alarms for Worker errors,
  D1/R2 failures and usage, provider delivery and cleanup backlog. Test
  access revocation and secret rotation on staging first. Only record
  redacted outcomes and timing; never log auth headers, codes, credentials
  or request bodies.

The existing forms are not wired to this Worker. A session probe or an
emulator pass does not establish browser integration or deliverability.

### Staging staff grants

There is no public grant endpoint and no mapping from Payload Admin,
profile kind, or Pro. An authorized Cloudflare operator must confirm
`whoami` and the staging D1 UUID from section 2, the owner's written
approval, and the controlled, verified member's permanent public ID
through an authenticated handoff. A public ID alone is not proof of
identity. Start with `reviewer`, and only give `moderator` to a separate,
approved test account when testing removal/restoration. Record the
operator, grant, reason and expiry/review date in a restricted operations
log. Staff access requires a session created within the last five minutes.

Replace `REPLACE_WITH_APPROVED_STAGING_ID` in these staging-only commands.
The insert will not elevate an existing reviewer; verify exactly one row
with the intended role. For the approved moderator test, change
`'reviewer'` to `'moderator'` and use the separately approved account.

```sh
pnpm --filter @nmellow/social-worker exec wrangler d1 execute DB --remote --config wrangler.local.jsonc --command "INSERT INTO social_staff (member_id, role, granted_at) SELECT auth_id, 'reviewer', unixepoch() * 1000 FROM members WHERE public_id = 'REPLACE_WITH_APPROVED_STAGING_ID' ON CONFLICT(member_id) DO NOTHING"
pnpm --filter @nmellow/social-worker exec wrangler d1 execute DB --remote --config wrangler.local.jsonc --command "SELECT m.public_id, s.role, s.granted_at FROM social_staff s JOIN members m ON m.auth_id = s.member_id WHERE m.public_id = 'REPLACE_WITH_APPROVED_STAGING_ID'"
```

Revoke after the probe, confirm the verification `SELECT` returns no rows,
and confirm the signed-in account gets `404` for `/api/social/v1/moderation/reports`.
Adding and revoking a test grant does not remove decision audit records.

```sh
pnpm --filter @nmellow/social-worker exec wrangler d1 execute DB --remote --config wrangler.local.jsonc --command "DELETE FROM social_staff WHERE member_id = (SELECT auth_id FROM members WHERE public_id = 'REPLACE_WITH_APPROVED_STAGING_ID')"
```

## 5. Data cutover and rollback

1. **Approve the transition.** Keep the existing Make version and CMS
   operational. Classify actual versus demo-labelled records with the owner.
   Export existing Payload documents only via the supported Payload CLI
   workflow with approvals. Record read time, counts, and schema versions.
   Keep access-controlled, encrypted backups with a retention owner. Do
   not import CMS admins, legacy sessions, unverified identities, or
   undocumented password hashes.
2. **Reconcile in staging.** Use idempotent source-ID mappings and repeatable
   dry-run and import reports. Relink real legacy app accounts through
   verified ownership and an approved mapping, never by display name or
   username alone. Reconcile counts, parent/child links, roles and statuses,
   slugs, audiences, and private R2 checksums/access. Preserve Community
   memberships/invitations/posts, Page teams/follows/workflows and inbox,
   profiles and cropped/source media. Page inbox data is not personal DMs.
3. **Schedule a cutover only after acceptance.** Use separate production
   resources and secrets. Schedule a write freeze and final reconciliation.
   Record D1 Time Travel bookmarks and R2 backups and account for writes
   accepted after cutover. Switch each workflow's reads and writes together
   to one authority. Don't use dual writes or demo/legacy auth fallback on
   Worker errors.
4. **Prefer code/routing rollback with current D1.** Stop new writes while
   deciding how to reconcile them. Before any D1 restore or replacement,
   preserve the highest `members` serial ever allocated, including deleted
   members, outside the database being restored. Preserve approved
   identity mappings and writes needed for reconciliation. With writes
   frozen, capture these D1 checks against the intended environment:

   ```sh
   pnpm --filter @nmellow/social-worker exec wrangler d1 time-travel info DB --config wrangler.local.jsonc
   pnpm --filter @nmellow/social-worker exec wrangler d1 execute DB --remote --config wrangler.local.jsonc --command "SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'members'), 0) AS high_water"
   ```

   Never infer the high-water mark from `MAX(members.serial)`. On an isolated
   restore, reconcile later legitimate members to their original IDs and
   verify the sequence is at least the saved high-water mark before allowing
   any allocation. Rehearse a new allocation strictly above that mark. If
   the mark or mapping cannot be recovered, keep registration off; never
   guess, reset, or reuse IDs. A Make code rollback does not roll back
   Payload, D1, or R2 data.

## Remaining launch gates

The staging entry covers account access, security, owned profile management,
People discovery, follows, and account connections. Blocking is enforced
by the Worker but its controls are not yet wired into staging. Live browser
acceptance, integration with the approved signed-in app,
legacy profile and source/cropped-media reconciliation, Community/Page cutover,
social moderation operation, profile field audiences, full settings, other
notification categories, non-image attachments, Pro billing, fundraising
verification and payments, and other connected capabilities remain open.
Worker feed, post report, and one-to-one message APIs (including request and
message notifications and realtime hints) aren't live in the existing UI.
Keep **Verify production delivery** pending until supervised app preview,
responsive/design-system regressions, `figma make verify-deploy` route-table
inspection, visits to every generated public route, and actual provider and
browser checks are complete. Fixed public pages must remain static. For any
relevant CMS changes, verify a unique published edit in a fresh production
request through the existing list/detail invalidation lifecycle.

## Production resource separation (pre-cutover)

Use `wrangler.example.jsonc` for development/staging and
`wrangler.production.example.jsonc` for a separate production Worker. Both
are templates with intentionally invalid D1 IDs and no route. Copy the latter
only to `wrangler.production.local.jsonc` and provision a **new** D1 database,
private R2 bucket, and production secrets. Prefer separate Cloudflare accounts;
restrict the development deploy identity so it cannot mutate production.
Do not reuse D1 UUIDs, R2 buckets, Worker/DO namespaces, auth secrets, widgets,
or sender configuration. Do not configure `STAGING_TURNSTILE_SITE_KEY` in
production. Use explicit `--config` on every Wrangler operation.

Before any production route is attached, independently compare actual binding
IDs and check the fresh D1 database has no members, posts, or messages after
schema migrations. Never run fixture or seed commands with production access;
do not restore a development bookmark into production. The current default
frontend still contains demo flows and is **not** an eligible production
frontend. A separate Worker config alone does not remove those flows.

Launch also requires real-account verification of server-enforced staff roles,
admin bootstrap and revocation, recovery and appeals, finance and support
workflows, backup/restore drills, and operational alerting. Cloudflare Email
Service still requires integration and separate authenticated sender setup;
verify actual mailbox receipt, failure handling, resend and replay limits in
staging before routing production. Never use shared fixture login credentials
as staff bootstrap credentials.

For a full frontend/CMS move, see the [Option B compatibility and staging gates](cloudflare-option-b.md).
