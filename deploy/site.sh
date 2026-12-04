#!/usr/bin/env bash
# Copy the placeholder homepage (site/) to the VPS: /var/www/tololink-site, served by
# host nginx on tololink.com (tololink docs/deployment/production.md, "The homepage").
#
#   deploy/site.sh
#
# TOLOLINK_SSH_HOST: the SSH host (an ~/.ssh/config alias reaching the VPS over WireGuard),
# default "tololink-vps". Your sudo password is asked once on the server.
set -euo pipefail
HOST="${TOLOLINK_SSH_HOST:-tololink-vps}"
cd "$(dirname "$0")/.."

staging="tololink-site-$$"
echo "==> shipping site/ to $HOST:~/$staging"
tar -C site -c . | ssh "$HOST" "mkdir -p ~/$staging && tar -x -C ~/$staging"

echo "==> installing into /var/www/tololink-site"
status=0
ssh -t "$HOST" "sudo rsync -rt --delete --chown=root:root --chmod=D755,F644 ~/$staging/ /var/www/tololink-site/" || status=$?
ssh "$HOST" "rm -rf ~/$staging" || true
exit "$status"
