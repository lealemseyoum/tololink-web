#!/usr/bin/env bash
# Runs Pages on the VPS for visual testing, reachable only over WireGuard. From the laptop:
#
#   deploy/vps/deploy-wg-test.sh            deploy the latest build of main
#   deploy/vps/deploy-wg-test.sh 0.3.0      deploy a release
#   deploy/vps/deploy-wg-test.sh down       stop it and delete its pages
#
# It connects with plain SSH (DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_PORT from deploy/vps/deploy.env),
# serves the web container on the server's WireGuard IP only (found by itself, or WG_IP), on
# PAGES_PORT (default 8090), and publishes the sample pages. It never touches 80/443 or
# ToloLink. Its files live in WG_TEST_DIR (default ~/tololink-pages-test) on the server.
#
# DEPLOY_SUDO=1 runs docker on the server through sudo (asks for your sudo password), for an
# SSH user that is not in the docker group. The GHCR login is then root's: `sudo docker login`.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
[[ -f "$here/deploy.env" ]] && source "$here/deploy.env"

: "${DEPLOY_HOST:?set DEPLOY_HOST in deploy/vps/deploy.env}"
DEPLOY_USER="${DEPLOY_USER:-deploy}"
DEPLOY_SSH_PORT="${DEPLOY_SSH_PORT:-22}"
WG_TEST_DIR="${WG_TEST_DIR:-tololink-pages-test}"
arg="${1:-main}"
arg="${arg#v}"

target="$DEPLOY_USER@$DEPLOY_HOST"
ssh_opts=(-p "$DEPLOY_SSH_PORT" -o ServerAliveInterval=30)
sudo=""
if [[ "${DEPLOY_SUDO:-0}" == 1 ]]; then sudo="sudo"; ssh_opts+=(-t); fi

if [[ "$arg" == down ]]; then
  # shellcheck disable=SC2029
  ssh "${ssh_opts[@]}" "$target" "cd '$WG_TEST_DIR' && $sudo docker compose down -v"
  exit 0
fi

echo "==> Copying compose.wg-test.yaml to $target:$WG_TEST_DIR/compose.yaml"
# shellcheck disable=SC2029
ssh "${ssh_opts[@]}" "$target" "mkdir -p '$WG_TEST_DIR'"
scp -P "$DEPLOY_SSH_PORT" -q "$here/compose.wg-test.yaml" "$target:$WG_TEST_DIR/compose.yaml"

# The server side is copied as a file and run with a terminal, so sudo can ask for a password.
remote="$(mktemp)"
trap 'rm -f "$remote"' EXIT
cat > "$remote" <<'REMOTE'
set -euo pipefail
dir="$1"; tag="$2"; wg_ip="$3"; port="$4"
cd "$dir"
command -v docker >/dev/null || { echo "Docker is not installed on the server (deploy/README.md, step 2)" >&2; exit 1; }

if [[ -z "$wg_ip" && -f .env ]]; then wg_ip="$(grep '^PAGES_BIND_IP=' .env | cut -d= -f2)"; fi
if [[ -z "$wg_ip" ]]; then
  wg_ip="$(ip -4 -o addr show type wireguard 2>/dev/null | awk '{print $4}' | cut -d/ -f1 | head -n1)"
fi
[[ -n "$wg_ip" ]] || { echo "No WireGuard interface with an IPv4 address found; run with WG_IP=<the server's wg address>" >&2; exit 1; }
ip -4 -o addr | grep -q " $wg_ip/" || { echo "$wg_ip is not an address of this server (ip -4 addr)" >&2; exit 1; }

# The port must be free, unless it is this deployment that holds it.
if [[ -z "$(docker compose ps -q web 2>/dev/null)" ]] && ss -Hltn "( sport = :$port )" | grep -Eq "($wg_ip|0\.0\.0\.0|\*|\[::\]):$port"; then
  echo "Port $port is already in use on the server:" >&2
  ss -ltnp "( sport = :$port )" >&2 || true
  echo "Pick another one: PAGES_PORT=<port> deploy/vps/deploy-wg-test.sh" >&2
  exit 1
fi

printf 'PAGES_BIND_IP=%s\nPAGES_PORT=%s\nPAGES_TAG=%s\n' "$wg_ip" "$port" "$tag" > .env
echo "==> Pulling images (tag $tag)"
docker compose --profile tools pull --quiet || {
  echo "Pull failed. The images are private: log in once on the server with a read:packages token," >&2
  echo "  echo '<token>' | docker login ghcr.io -u lealemseyoum --password-stdin   (with sudo if you deploy with DEPLOY_SUDO=1)" >&2
  exit 1
}
docker compose up -d --remove-orphans
status=""
for _ in $(seq 1 20); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q web)" 2>/dev/null || true)"
  [[ "$status" == healthy ]] && break
  sleep 2
done
[[ "$status" == healthy ]] || { echo "web is not healthy: $status" >&2; docker compose logs --tail 50 web >&2; exit 1; }

echo "==> Publishing the sample pages"
docker compose run --rm -T renderer fixture all /srv/pages test | grep '"url"' | sed 's/.*"url": "\(.*\)".*/    \1/'
if command -v curl >/dev/null && ! curl -fsS -o /dev/null --max-time 5 "http://$wg_ip:$port/healthz"; then
  echo "web is healthy, but http://$wg_ip:$port/healthz does not answer on the server" >&2; exit 1
fi
echo "==> Open over WireGuard:"
echo "    editor        http://$wg_ip:$port/"
echo "    sample page   http://$wg_ip:$port/p/link-in-bio-basic"
REMOTE
scp -P "$DEPLOY_SSH_PORT" -q "$remote" "$target:$WG_TEST_DIR/.deploy-remote.sh"
# shellcheck disable=SC2029
ssh "${ssh_opts[@]}" "$target" \
  "$sudo bash '$WG_TEST_DIR/.deploy-remote.sh' '$WG_TEST_DIR' '$arg' '${WG_IP:-}' '${PAGES_PORT:-8090}'"
