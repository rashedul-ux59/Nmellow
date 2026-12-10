# nmellow Cloudflare migration audit

This is a source and storage audit of the existing Make app, not a browser
acceptance test. The Cloudflare Worker is additive. No Next.js routes, React
components, design tokens, managed Payload schema, or existing documents
are being replaced by this first slice.

## Routes and ownership

| Route or in-app view | Existing interaction/data owner | Migration requirement |
| --- | --- | --- |
| `/`, auth and onboarding | `NmellowClient` mounts `App`; `AuthExperience` owns welcome, sign-up, email code/resend/change, login, recovery, profile setup, interests, follows and onboarding preferences. `authClient` delegates to the demo service. The separate `/api/app-auth` Payload flow is gated by `DEMO_MODE` and has a previously documented session-validation issue. | Replace the adapter, not the forms. Map verified registration and recovery steps to real provider challenges; do not turn Continue Exploring into a signed-in session. Separately decide phone and social-provider policy. |
| Home, Discover, People and global search | `App` uses in-app view state at `/`. `/discover`, `/people`, and `/messages` are intentional compatibility redirects. `SearchBox`, topic chips, filters, and keyboard navigation are reusable; search/ranking/connection requests currently operate on loaded samples and browser state. `/api/profile/people` supports the separate audience picker, not the main People grid. | Preserve navigation and filtering UI; use paginated, permission-scoped server data. Separate account IDs, profile IDs, usernames, and display names. |
| Home feed, Create, Saved, report/share, profile content tabs | `CreatePopup` composes eight content types. Publish prepends a local post; `Post` uses memory or local storage for reactions, replies, saved state, votes, and reports; `ReportPostModal` does not submit evidence. Sharing has browser functionality but generally points to the shell, not a post permalink. Payload `posts` is an unrelated title/rich-text collection with no feed wiring. | Model content type fields and ownership, media, audience, voting, threaded comments, reactions, reports, bookmarks and permalinks. Fundraiser payment and verification fields must remain server-owned and must not imply money was collected. |
| Profile and account switcher | `profileStore`, onboarding and `ProfileManagement` create and delete browser-only profiles, including seeded profiles and noncanonical identifiers. `EditProfilePage` uses `/api/profile` and `/api/profile/media`, with a legacy local mapping and a separate account dialog. Payload models field-specific audiences, cropped/source images, custom audience IDs and account-level relationships. Public profile links are not a conventional Next.js profile route. | Preserve field-level privacy, profile switching, cropping, links and form UX. Map existing account/relationship identities before changing which backend authorizes edits. Do not import browser samples or expose source image metadata. |
| `/communities`, `/communities/[slug]` and the Communities tab | Cached Payload public directory/detail; `CommunityFeature` uses `/api/communities` for creation, edits, joins, invitation acceptance, memberships, posting, and review. `CommunitiesPage` mixes demo directory items with real data. Private community metadata is public by design; gated posts are not. No real deletion flow. | Preserve slugs, members, invitations, roles, post status and media; move each read/write path together; add deletion and explicit membership/visibility rules. |
| `/pages`, `/pages/[slug]` and Pages workspace | `PagesFeature` has Payload-backed public browsing, followers, team roles, posts with draft/pin/archive states, settings and a page inbox. Cached public reads and invalidation are separate from private management. Private workspaces use a query entry at `/pages`. Some persisted records are demo-labelled. | Keep it working throughout migration, including legacy slugs and public updates. Page inbox is not personal DM history. Inventory real versus demo-labelled documents before any archive/removal. |
| Messages | The existing conversation shell, unread/group filters, read indicators, composer, attachment/voice previews and clear/mute/block menus use local samples and state. New conversation, calling, and reporting lack a service. Voice recordings are not sent anywhere. | D1 membership, history, attachments and receipts, then authenticated Durable Objects for live delivery/presence. Membership, blocks and session checks must apply to both reads and live events. Calling is a separate provider/product decision. |
| Notifications | Header popover and Notifications page share `initialNotifications` and local mark-read/follow-back state. No event source or persistence. | Use a D1 notification/event model and recipient preferences with real resource IDs. Do not send stale/private payloads to sockets or cache them in KV. |
| Settings and Feed Controls | `SettingsCategoryContent`, `FeedPreferencesPage`, and `SecurityVerificationPanel`: account/profile lifecycle, security/contact recovery/2FA/identity/sessions, privacy/audience, feed/recommendations, content, notifications, messages, ads, appearance/accessibility, billing, data/export, wellbeing, and help/legal. Many are device-only `localStorage` toggles or explicit unavailable actions. Security uses `mockSecurityService`. Modesty Shield can call a configured detection endpoint but has no default analysis service. | Apply real settings in the owning API, not merely save arbitrary toggles. Preserve theme/accessibility behavior; local draft and ephemeral UI state are fine, but security and privacy cannot fall back to browser data. |
| Menus, dashboards, help/legal | Profile/App Menu route locally; actions such as help, report a problem, ads, games, events, memories, activity, and orders can show an unavailable message. Creator and Business dashboards include sample analytics and exports. Terms/Privacy actions are placeholders. | Replace each with an actual capability and error/empty states or an explicit reviewed launch scope. Publish owner-approved legal policy; don't invent payment, ad, analytics, or verification outcomes. |
| `/admin`, `/api/[...slug]`, Payload GraphQL, generated asset route and error surfaces | The CMS admin uses its separate admin identity and managed routes; user/profile/media and Pages/Communities APIs are separate Next route handlers. Make branding assets and standard error views are independent. | Keep managed routes and CMS credentials untouched. Build social-platform moderation separately with audited grants; never make a profile type an admin role. |

## Observed storage

Read-only Payload CLI counts in the audit workspace: 7 app users, 0 profiles,
0 profile relationships, 0 CMS `posts`; 1 community with 1 member record
and 5 posts; 5 Pages with 11 page posts, 1 page inbox message, 0 page follows
and 0 page team records; 13 media records, 0 folders and 0 tags. Counts are
not a classification of live vs sample records. No account email, credential,
private message, or actual media file was exported.

The pre-change Make production build classified the homepage and directory
entries as static, generated five SSG detail URLs, and kept the three legacy
redirect entries static. All 11 public URLs gave the expected HTTP result
(8 HTML 200s and 3 redirects). That check is not evidence that demos,
signed-in controls, or new provider calls work in a browser.

## Cutover gates

1. **Accounts first.** Verify the isolated D1/Worker registration, immutable ID
   allocation, session revocation, privacy and media flows on Cloudflare staging.
   The Payload admin identity is never imported. Map existing *app* account IDs
   to new identities through verified account recovery; do not copy undocumented
   credential hashes, existing cookies, or local demo accounts.
2. **Migrate and reconcile, then switch.** Obtain approval for the data transition.
   Export through the supported Payload path, back up before changes, and run a
   read-only inventory followed by an idempotent staging import. Preserve slugs,
   relationships and visibility, verify counts, parent-child links and R2
   checksums, and freeze writes only for a scheduled final reconciliation.
   Route each workflow to one source of truth. Keep a backup and a rollback
   window with an explicit plan for writes accepted after cutover. Avoid
   restoring an older D1 sequence that could recycle already issued numbers.
3. **Complete feature and permission coverage.** Wire the existing auth/profile
   components, then feed/People, Communities/Pages, messages/notifications,
   Settings and moderation. Keep personalized data uncached. Reserve KV for
   non-sensitive derived data such as a public taxonomy or invalidatable
   rankings; never use it for sessions, access, bans or blocks.
4. **Launch only after evidence.** Run browser acceptance tests across the
   existing responsive bands and themes, including two accounts and moderator
   permission boundaries. Verify fresh public list/detail requests after writes
   and slug changes. Exercise rate limits, provider outages, real delivery,
   data deletion, backup recovery, and operational alerting before inviting
   users. This slice has no production traffic or credential cutover.

See the [staging and cutover runbook](cloudflare-runbook.md) for provisioning,
acceptance, and allocator-safe rollback procedures.
