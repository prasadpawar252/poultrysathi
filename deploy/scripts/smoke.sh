#!/usr/bin/env bash
# Quick checks on a running system. It changes no data.   smoke.sh https://farm.example.com
set -euo pipefail
u="${1:?Give the address}"; ok() { echo "ok    $1"; }; bad() { echo "FAIL  $1" >&2; exit 1; }
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 15 --retry 5 --retry-connrefused --retry-delay 3 "$@"; }
[ "$(code "$u/healthz")" = 200 ] && ok "web server" || bad "web server"
curl -sf --max-time 15 --retry 5 "$u/api/v1/health/ready" | grep -q '"ok":true' && ok "API, database and Redis" || bad "API, database and Redis"
curl -sf --max-time 15 "$u/login" | grep -q PoultrySaathi && ok "sign-in page" || bad "sign-in page"
curl -sf --max-time 15 "$u/manifest.webmanifest" | grep -q '"icons"' && ok "installable app" || bad "installable app"
[ "$(code "$u/api/v1/batches")" = 401 ] && ok "farm data needs sign-in" || bad "farm data needs sign-in"
