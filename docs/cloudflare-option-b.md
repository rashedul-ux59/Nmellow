# Option B: compatibility and staging gates

This supplements the [repository audit](cloudflare-audit.md) and [operator runbook](cloudflare-runbook.md). It is not a deployment record. The Make and Social Worker builds remain unchanged.

| Package | Installed or proposed | Registry compatibility checked |
| --- | --- | --- |
| `payload`, `@payloadcms/next` | `4.0.0-beta.3` installed | Payload Next accepts Next `>=16.4.0 <17.0.0`. |
| `@payloadcms/db-d1-sqlite` | `4.0.0-beta.3` candidate | Exact matching Payload peer. The package is not named `@payloadcms/db-d1`. |
| `@payloadcms/storage-r2` | `4.0.0-beta.3` candidate | Exact matching Payload peer; Node `>=24.15.0`. |
| `@opennextjs/cloudflare` | `1.20.20` candidate | Next 16 minimum `16.4.5`; Wrangler `^4.148.0`; `rclone.js` `^0.6.6` peer. |
| `next`, `wrangler` | `16.4.3` and Social Worker `4.172.1` installed | Next `16.4.5` exists and is in both peer ranges. This is not runtime evidence. |

Do not downgrade Payload or bypass peer requirements. Keep all Payload runtime packages aligned and the default Make app intact. The local harness overlays only a disposable copy: standard Payload config, native Admin bootstrap/logout, and OpenNext configuration. The managed root config, Admin routes, image loader, dependency lock and `.figma/make` lifecycle are unchanged. Moving the CMS is not a blind config replacement:

- Identify replacement CMS operator authentication and bootstrap before changing `/admin`. Do not migrate Figma SSO tokens, undocumented credentials or active sessions. Keep app sessions and social staff authorization separate.
- Profile and Page upload handlers currently use native Sharp; verify equivalent decoding/crop behavior in workerd before replacing it. Preserve private upload authorization and `no-store`; an optimizer cache must not serve protected media to a different user.
- Both detail `generateStaticParams` functions read Payload. Define how an isolated staging build receives authorized snapshot data without production bindings or embedded secrets, then prove list/detail invalidation and affected media invalidation on a fresh request. Keep fixed routes static.
- Generate and apply Payload schema migrations against a blank disposable **Payload** D1 before importing approved data. Compare ID types and reconcile source IDs, relations, slugs, crop originals and checksums. Follow the existing runbook for approved exports, backups, Social D1 allocator high-water preservation and rollback. Do not use Social D1 as a Payload database.

## Local Workerd gate — not hosted staging

From the repository root, run `cloudflare/frontend-local/prepare.sh` using the project toolchain. Use the **Disposable checkout** path it prints for the following command, never the Make project root:

```sh
cd "$DISPOSABLE_CHECKOUT"
env -i HOME="$HOME" PATH="$PATH" CI=1 WRANGLER_SEND_METRICS=false \
  pnpm exec opennextjs-cloudflare preview -- --local --ip 127.0.0.1 --port 8917
```

The harness creates a local-only secret and starts from blank emulator storage. It runs the Payload migrations and builds with Webpack; Turbopack compiled Next.js but OpenNext failed to resolve a generated Drizzle Kit external. D1 UUID mode preserves the application's string ID contract. A shorter physical `prof` table prefix fits the adapter identifier limit without changing the `profiles` slug, fields or API. The initial migration is for the blank local database only. Never deploy the emulator manifest or use the disposable secret outside that checkout.

| Check | Observed locally |
| --- | --- |
| Build and boot | The Webpack build produced `.open-next/worker.js`, which served requests in Workerd. |
| CMS Admin | Created the first local Admin in the native UI, then signed in from a fresh browser context. Anonymous access to the Admin upload screen redirected to login; an anonymous multipart upload returned `403`. The app-user session did not confer Admin identity. |
| R2 access through Payload | Admin uploaded a PNG, retrieved matching bytes with `private, no-store`, and decoded the image in Chromium. An owner-only fixture created through the Payload CLI returned `200` for its owner and `403` anonymously, both before and after the owner fetched it. The ownerless Admin upload is editorial media; the existing access rule intentionally allows public reads of such uploads. |
| CMS read freshness | A synthetic Page populated its list and detail routes. After an Admin edit to related media metadata, both warmed public routes returned the unique new value in fresh unauthenticated requests without a rebuild. This proves the related-media metadata path locally; binary replacement, rendered-image dimensions on public pages, slug changes and other write paths have not been accepted. |
| Public route smoke check | `/`, `/pages` and `/communities` returned `200`; `/discover`, `/messages` and `/people` kept their existing `307` redirects; unknown Page and Community slugs returned `404`. |
| **Blocked: app upload routes** | Authenticated PNG requests to `/api/profile/media` and `/api/pages/media` returned `500` in Workerd. Both handlers depend on native Sharp. A Worker-compatible implementation must preserve validation, decoding, rotation, crop/resize behavior, ownership and caching before these routes can pass. Admin's generic upload passing is not a substitute. |

Wrangler was not authenticated to a Cloudflare account. No hosted staging resources or deployment, data import, GitHub connection, production verification, or cutover took place. Protect the hosted Admin entry point before first-user bootstrap, and verify Admin recovery, private R2 settings and access, CMS freshness, and upload parity on that tier. **Verify production delivery** remains pending. Do not treat the local artifact as eligible for production.

## Cloudflare staging build command (build only)

Do not run `pnpm build` at the repository root for Cloudflare. That is the Make build: it runs `payload build`, loads `buildFigmaConfig()`, and fails outside Make because it cannot resolve the environment ID. Do not add `FIGMA_EID` to Cloudflare or edit the Make build to work around it.

| Setting | Value |
| --- | --- |
| Working directory | Repository root |
| Build | `sh cloudflare/frontend-local/prepare.sh --artifact` |
| Deploy | Not enabled. The build does not invoke Wrangler deploy or target any remote resources. |
| Node / pnpm | `24.15.0` / `10.34.3` |
| Worker entry / assets, relative to repository root | `cloudflare/frontend-local/.open-next/worker.js` / `cloudflare/frontend-local/.open-next/assets` (`ASSETS`) |
| Optional public build setting | `NM_STAGE_SITE_URL`: the actual staging HTTPS origin, without path or trailing slash. Omit for the loopback preview. |

The command copies the app inputs to a disposable checkout, installs the pinned Cloudflare dependencies, overlays standard Payload with D1 and R2, regenerates the native Admin import map, and runs `pnpm exec opennextjs-cloudflare build`. OpenNext invokes `next build --webpack` in the copy, not the root `payload build`. The isolated config uses one prerender worker to avoid competing Workerd processes opening the same local SQLite state. Only after the Worker entry and asset directory are present does the command export the `.open-next` directory. The database used during prerendering is blank and local; no hosted or existing CMS data is read or imported. The Make image loader still imports `@payloadcms/figma/next-image-loader`, so the build retains that dependency.

The default Wrangler manifest in this directory is for the emulator only. For an authorized hosted run, use [the staging manifest example](../cloudflare/frontend-local/wrangler.staging.example.jsonc) as the starting point for a separate `wrangler.staging.local.jsonc` with staging-only D1/R2/cache resources, and set the runtime Payload secret in Cloudflare. The example has a sentinel D1 ID, no public routes and no secrets. Changing the Cloudflare dashboard's build command is separate from this repository change; this build does not connect GitHub or deploy an artifact.

## Bindings and secrets

For each tier, the frontend owns `PAYLOAD_DB` (D1), `PAYLOAD_MEDIA` (private R2), `NEXT_INC_CACHE_R2_BUCKET` (separate R2), and `IMAGES`. The Social Worker retains `DB` (D1), `MEDIA` (private R2), `IMAGES`, `MEMBER_STREAM` and the existing rate-limit bindings. The frontend owns the tier’s custom domain; only the matching `/api/social/v1/*` path routes to Social. Create separate widgets, email sender configuration, and physical data resources in each tier.

Front-end self-hosted Payload will need its own `PAYLOAD_SECRET` and an approved Admin bootstrap process. Social needs `BETTER_AUTH_SECRET`, `TURNSTILE_SECRET_KEY`, a public staging-only site key and a verified sender; current transport requires `RESEND_API_KEY` pending any separately verified Cloudflare Email Service integration. Workers Builds needs authorized GitHub and Cloudflare deployment access. Supply secret values only through Cloudflare’s secret store; never use production credentials in build-time probes or local tests.

Once the operator has the four filled JSONC manifests, run:

```sh
node cloudflare/check-topology.mjs FRONTEND_STAGE SOCIAL_STAGE FRONTEND_LIVE SOCIAL_LIVE
```

The check rejects shared required storage IDs/names, zero D1 IDs, preview storage overrides, demo variables in production, conflicting Worker names and overly broad Social routes. It runs offline: verify resource ownership, bucket privacy, account access, DNS and exact bindings independently in Cloudflare before any deployment.

## Launch gates

Use the existing runbook to deploy isolated staging only, apply Social migrations and exercise the live challenge, real mailbox, sessions, deletion and role boundaries. Default auth, feed, DMs, notifications and much of Settings are not wired to Worker APIs; existing Pages/Communities remain on managed Payload, with record classification and account relinking pending. Before cutover verify all those surfaces in multiple browser accounts, rehearse backup/restore, verify Admin and protected upload access, and get explicit cutover approval. Do not enable live routing or modify production data before then.
