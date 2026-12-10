# Option B: compatibility and staging gates

This supplements the [repository audit](cloudflare-audit.md) and [operator runbook](cloudflare-runbook.md). It is not a deployment record. The Make and Social Worker builds remain unchanged.

| Package | Installed or proposed | Registry compatibility checked |
| --- | --- | --- |
| `payload`, `@payloadcms/next` | `4.0.0-beta.3` installed | Payload Next accepts Next `>=16.4.0 <17.0.0`. |
| `@payloadcms/db-d1-sqlite` | `4.0.0-beta.3` candidate | Exact matching Payload peer. The package is not named `@payloadcms/db-d1`. |
| `@payloadcms/storage-r2` | `4.0.0-beta.3` candidate | Exact matching Payload peer; Node `>=24.15.0`. |
| `@opennextjs/cloudflare` | `1.20.20` candidate | Next 16 minimum `16.4.5`; Wrangler `^4.148.0`; `rclone.js` `^0.6.6` peer. |
| `next`, `wrangler` | `16.4.3` and Social Worker `4.172.1` installed | Next `16.4.5` exists and is in both peer ranges. This is not runtime evidence. |

Do not downgrade Payload or bypass peer requirements. Before changing live build ownership, validate a staging-only Next patch and adapter build, keeping all Payload runtime packages aligned. Make repository instructions still protect `buildFigmaConfig`, the generated Admin routes, Figma image loader and `.figma/make` lifecycle; retiring those constraints needs an explicit instruction update for the migration, not edits around the platform wrapper. In particular, moving the CMS is not a blind config replacement:

- Identify replacement CMS operator authentication and bootstrap before changing `/admin`. Do not migrate Figma SSO tokens, undocumented credentials or active sessions. Keep app sessions and social staff authorization separate.
- Profile and Page upload handlers currently use native Sharp; verify equivalent decoding/crop behavior in workerd before replacing it. Preserve private upload authorization and `no-store`; an optimizer cache must not serve protected media to a different user.
- Both detail `generateStaticParams` functions read Payload. Define how an isolated staging build receives authorized snapshot data without production bindings or embedded secrets, then prove list/detail invalidation and affected media invalidation on a fresh request. Keep fixed routes static.
- Generate and apply Payload schema migrations against a blank disposable **Payload** D1 before importing approved data. Compare ID types and reconcile source IDs, relations, slugs, crop originals and checksums. Follow the existing runbook for approved exports, backups, Social D1 allocator high-water preservation and rollback. Do not use Social D1 as a Payload database.

## Intended Workers Builds settings (not enabled)

| Setting | Value |
| --- | --- |
| Working directory | Repository root |
| Build | `pnpm install --frozen-lockfile && pnpm exec opennextjs-cloudflare build` |
| Deploy | `pnpm exec wrangler deploy` |
| Node / pnpm | `24.15.0` / `10.34.3` |
| Worker entry / assets | `.open-next/worker.js` / `.open-next/assets` (`ASSETS`) |

The future **root** package build must generate the Payload import map, then run `next build`. Do not enable the GitHub deploy integration until the root config is staging-only, explicitly reviewed, and the build has passed without Figma-managed secrets. Use a separately approved production deployment and permissions. No root Workers config or OpenNext dependency was added by this gate.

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
