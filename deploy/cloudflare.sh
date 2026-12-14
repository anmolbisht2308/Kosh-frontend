#!/usr/bin/env bash
# Build the static site against the live API and deploy it to Cloudflare Workers (worker "kosh").
# Override the API with NEXT_PUBLIC_API_URL=... ./deploy/cloudflare.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-https://kosh-api-xkzyojhuma-el.a.run.app}"
export NEXT_TELEMETRY_DISABLED=1
rm -rf out
npx next build
grep -rq "$NEXT_PUBLIC_API_URL" out/_next/static || { echo "API URL missing from the build" >&2; exit 1; }
npx wrangler deploy
