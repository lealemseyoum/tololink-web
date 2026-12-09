#!/usr/bin/env bash
# Deploys a Pages release to the server from your laptop, over SSH.
#
#   deploy/vps/deploy.sh 0.3.0      deploy images :0.3.0 (the release tag v0.3.0, without the v)
#   deploy/vps/deploy.sh main       deploy the latest build of main
#   deploy/vps/deploy.sh            redeploy the tag the server runs now
#
# Settings: deploy/vps/deploy.env (copy deploy.env.example), or the same variables in the
# environment. The server needs the one-time setup in deploy/README.md first.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
[[ -f "$here/deploy.env" ]] && source "$here/deploy.env"

: "${DEPLOY_HOST:?set DEPLOY_HOST in deploy/vps/deploy.env}"
DEPLOY_USER="${DEPLOY_USER:-deploy}"
DEPLOY_DIR="${DEPLOY_DIR:-/opt/tololink-pages}"
DEPLOY_SSH_PORT="${DEPLOY_SSH_PORT:-22}"
tag="${1:-}"
tag="${tag#v}"

target="$DEPLOY_USER@$DEPLOY_HOST"
ssh_opts=(-p "$DEPLOY_SSH_PORT" -o ServerAliveInterval=30)

echo "==> Copying compose.yaml and Caddyfile to $target:$DEPLOY_DIR"
scp -P "$DEPLOY_SSH_PORT" -q "$here/compose.yaml" "$here/Caddyfile" "$target:$DEPLOY_DIR/"

echo "==> Deploying ${tag:-the current tag}"
# shellcheck disable=SC2087
ssh "${ssh_opts[@]}" "$target" bash -s -- "$DEPLOY_DIR" "$tag" <<'REMOTE'
set -euo pipefail
dir="$1"; tag="$2"
cd "$dir"
[[ -f .env ]] || { echo "missing $dir/.env (see deploy/README.md)" >&2; exit 1; }
if [[ -n "$tag" ]]; then
  if grep -q '^PAGES_TAG=' .env; then sed -i "s/^PAGES_TAG=.*/PAGES_TAG=$tag/" .env
  else echo "PAGES_TAG=$tag" >> .env; fi
fi
echo "PAGES_TAG=$(grep '^PAGES_TAG=' .env | cut -d= -f2)"
docker compose --profile tools pull --quiet
docker compose up -d --remove-orphans
docker image prune -f >/dev/null
for i in $(seq 1 20); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q web)" 2>/dev/null || true)"
  [[ "$status" == healthy ]] && break
  sleep 2
done
docker compose ps
[[ "$status" == healthy ]] || { echo "web is not healthy: $status" >&2; docker compose logs --tail 50 web >&2; exit 1; }
REMOTE

domain="$(ssh "${ssh_opts[@]}" "$target" "grep '^PAGES_DOMAIN=' '$DEPLOY_DIR/.env' | cut -d= -f2")"
if [[ -n "$domain" ]] && curl -fsS -o /dev/null --max-time 15 "https://$domain/healthz"; then
  echo "==> https://$domain/ is up"
else
  echo "==> Deployed, but https://$domain/healthz did not answer yet (DNS or the certificate may still be pending)" >&2
fi
