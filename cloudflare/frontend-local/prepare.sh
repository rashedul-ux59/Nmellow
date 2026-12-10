#!/bin/sh
set -eu

here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../.." && pwd)
stage=$(mktemp -d /tmp/nmellow-frontend-local.XXXXXXXX)
printf 'Disposable checkout: %s\n' "$stage"

# Only copy app inputs. Never copy managed runtime state, env files, or
# existing Wrangler state. The site JSON is checked-in public metadata.
cd "$root"
cp -R src public package.json pnpm-lock.yaml pnpm-workspace.yaml .mise.toml \
  postcss.config.mjs tsconfig.json figma-image-loader.ts "$stage/"
mkdir -p "$stage/cloudflare" "$stage/.figma/make"
cp cloudflare/package.json "$stage/cloudflare/"
cp .figma/make/site.json "$stage/.figma/make/"
cp "$here/next.config.ts" "$here/open-next.config.ts" "$here/wrangler.jsonc" "$stage/"
cp "$here/payload.config.ts" "$stage/src/payload.config.ts"
cp -R "$here/migrations" "$stage/src/"
rm "$stage/src/app/(payload)/admin/logout/route.ts"

cd "$stage"
exec env -i HOME="$HOME" PATH="$PATH" CI=1 WRANGLER_SEND_METRICS=false \
  NODE_EXTRA_CA_CERTS="${NODE_EXTRA_CA_CERTS:-}" \
  SSL_CERT_FILE="${SSL_CERT_FILE:-/etc/ssl/certs/ca-certificates.crt}" \
  NEXT_TELEMETRY_DISABLED=1 sh -eu <<'LOCAL'
umask 077
node --input-type=module -e '
  import { randomBytes } from "node:crypto"
  import { writeFileSync } from "node:fs"
  writeFileSync(".dev.vars", "PAYLOAD_SECRET=" + randomBytes(48).toString("hex") + "\n", { flag: "wx" })
'
pnpm add -w -E next@16.4.5 @opennextjs/cloudflare@1.20.20 \
  @payloadcms/db-d1-sqlite@4.0.0-beta.3 @payloadcms/storage-r2@4.0.0-beta.3 \
  wrangler@4.172.1 rclone.js@0.6.6 sass@1.109.0
pnpm pkg set 'scripts.build=next build --webpack'
NM_PAYLOAD_CLI=1 pnpm exec payload generate:importmap
NM_PAYLOAD_CLI=1 pnpm exec payload migrate
NM_PAYLOAD_CLI=1 pnpm exec payload migrate:status
set -a
. ./.dev.vars
set +a
pnpm exec opennextjs-cloudflare build
LOCAL
