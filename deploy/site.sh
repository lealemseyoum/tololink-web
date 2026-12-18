#!/usr/bin/env bash
# Copy the homepage (site/) to the VPS: /var/www/tololink-site, served by host nginx on
# tololink.com (tololink docs/deployment/production.md, "The homepage").
#
#   deploy/site.sh [--offline]
#
# The plan numbers (prices, limits, which plan has what) are read from the API's plans list and
# written into the page first (deploy/site-render.mjs; needs node). The homepage stays static files.
# --offline ships the numbers already in the HTML, when the API cannot be reached.
# TOLOLINK_API_URL: where to read the plans, default https://api.tololink.com.
#
# TOLOLINK_SSH_HOST: the SSH host (an ~/.ssh/config alias reaching the VPS over WireGuard),
# default "strato". Your sudo password is asked once on the server.
set -euo pipefail
HOST="${TOLOLINK_SSH_HOST:-strato}"
cd "$(dirname "$0")/.."

command -v node >/dev/null || { echo "site.sh: node is needed (it fills in the plan numbers)" >&2; exit 1; }
built="$(mktemp -d)"
trap 'rm -rf "$built" "$built.plans.json"' EXIT
echo "==> filling in the plan numbers"
if [[ "${1:-}" == "--offline" ]]; then
    node deploy/site-render.mjs "$built" --offline
else
    # curl, not Node, fetches the list: curl trusts the private-mode certificate in the system store.
    api="${TOLOLINK_API_URL:-https://api.tololink.com}"
    curl -fsS --max-time 20 "${api%/}/api/v1/plans" -o "$built.plans.json" \
        || { echo "site.sh: could not read the plans from $api (use --offline to ship the numbers already in the page)" >&2; exit 1; }
    node deploy/site-render.mjs "$built" --plans "$built.plans.json"
    rm -f "$built.plans.json"
fi

staging="tololink-site-$$"
echo "==> shipping the site to $HOST:~/$staging"
tar -C "$built" -c . | ssh "$HOST" "mkdir -p ~/$staging && tar -x -C ~/$staging"

echo "==> installing into /var/www/tololink-site"
status=0
ssh -t "$HOST" "sudo rsync -rt --delete --chown=root:root --chmod=D755,F644 ~/$staging/ /var/www/tololink-site/" || status=$?
ssh "$HOST" "rm -rf ~/$staging" || true
exit "$status"
