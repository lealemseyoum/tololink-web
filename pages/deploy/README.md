# Deploying Pages

Pages ships as two Docker images, built by GitHub Actions and stored in GHCR:

| Image | What it is |
|---|---|
| `ghcr.io/lealemseyoum/tololink-pages-web` | nginx: the editor at `/`, published pages at `/p/<slug>`, fonts at `/p/_assets/` |
| `ghcr.io/lealemseyoum/tololink-pages-renderer` | Node: the engine CLI (`publish`, `unpublish`, `validate`, ...) that writes pages to the volume, or with `serve` the HTTP API a host's backend calls ([embedding.md](../docs/embedding.md#2-the-renderer-http-api)) |

Both use the `pages` volume, mounted at `/srv/pages` (read-only in `web`). On the server,
Caddy sits in front and handles HTTPS with Let's Encrypt certificates that renew themselves.

```
internet ──443──> caddy ──> web (nginx) ──reads──> [pages volume] <──writes── renderer (run per command)
```

**Why Caddy in front of nginx?** nginx serves everything (editor, pages, CSP and cache
headers). Caddy only terminates HTTPS: it gets and renews Let's Encrypt certificates by
itself, redirects HTTP to HTTPS and speaks HTTP/3, with a five-line config and no certbot or
renewal cron.

## Images and tags

`.github/workflows/images.yml` builds both images on every push. It pushes them only for:

| Event | Tags |
|---|---|
| Push to `main` | `main`, `sha-<short sha>` |
| Tag `v1.2.3` | `1.2.3`, `1.2`, `latest` |

Other branches only build, which checks the Dockerfile. The images inherit the repository's
visibility, so they are private: the server logs in to GHCR with a token (step 3).

To cut a release:

```sh
git checkout main && git pull
git tag v0.3.0 && git push origin v0.3.0
# wait for the "Images" workflow to finish (GitHub > Actions), then:
deploy/vps/deploy.sh 0.3.0
```

## Run it locally

```sh
docker compose up --build                                    # http://localhost:8080/
docker compose run --rm renderer fixture business-card /srv/pages
# open http://localhost:8080/p/business-card
docker compose down -v                                       # stop and drop the volume
```

## One-time server setup (Strato VPS)

Placeholders: `203.0.113.10` is the VPS IP, `pages.example.com` the domain, `deploy` the
SSH user, `admin@example.com` your email. The steps assume Ubuntu 24.04 (or Debian 12),
which Strato offers as an image.

### 1. DNS

At your DNS provider (or Strato's domain panel), add an `A` record `pages.example.com` →
`203.0.113.10` (and `AAAA` if the VPS has IPv6). Caddy can only get a certificate once this
resolves.

### 2. SSH user, firewall, Docker

From the laptop, copy your key to the server (Strato emails the initial root password):

```sh
ssh-copy-id root@203.0.113.10
ssh root@203.0.113.10
```

On the server, as root:

```sh
apt update && apt -y upgrade

# A deploy user that logs in with your key and may run Docker
adduser --disabled-password --gecos "" deploy
mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/
chown -R deploy:deploy /home/deploy/.ssh && chmod 700 /home/deploy/.ssh

# Docker Engine and the compose plugin, from Docker's repository
curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy

# Firewall: SSH, HTTP (certificate challenge, redirect) and HTTPS (TCP + UDP for HTTP/3)
apt -y install ufw
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
ufw --force enable

# Optional, once key login as deploy works: no passwords, no root login
sed -i -e 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' \
       -e 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
systemctl restart ssh

# The app folder
mkdir -p /opt/tololink-pages && chown deploy:deploy /opt/tololink-pages
```

If the Strato server panel has a firewall enabled for the VPS, allow ports 80 and 443 there too.

Note: Docker publishes ports through its own iptables rules, so `ufw` does not limit ports
that containers publish. Only Caddy publishes ports (80, 443) in `compose.yaml`.

### 3. Log in to GHCR

On GitHub, create a token for the server: Settings > Developer settings > Personal access
tokens > Tokens (classic) > Generate new token, scope **`read:packages`** only. Then, on the
server as `deploy`:

```sh
ssh deploy@203.0.113.10
echo '<token>' | docker login ghcr.io -u lealemseyoum --password-stdin
```

The login is saved in `~/.docker/config.json` and `deploy.sh` reuses it.

### 4. Server settings

Still as `deploy`, create `/opt/tololink-pages/.env` from
[`vps/.env.example`](vps/.env.example):

```sh
cat > /opt/tololink-pages/.env <<'EOF'
PAGES_DOMAIN=pages.example.com
ACME_EMAIL=admin@example.com
PAGES_SITE=main
PAGES_SITES={"main":{"base_url":"https://pages.example.com/p/"}}
PAGES_TAG=latest
EOF
```

`PAGES_SITE` is the site nginx serves at `/p/`; it must be a key of `PAGES_SITES`.

### 5. Laptop settings

In your clone, copy the example (the copy is ignored by git) and fill it in:

```sh
cp deploy/vps/deploy.env.example deploy/vps/deploy.env
# DEPLOY_HOST=203.0.113.10  DEPLOY_USER=deploy  DEPLOY_DIR=/opt/tololink-pages
```

### 6. First deploy

```sh
deploy/vps/deploy.sh 0.3.0      # or "main" before the first release tag
```

Then open `https://pages.example.com/`. The first request can take a few seconds while Caddy
gets the certificate.

### Sharing the VPS with ToloLink (or anything else on 80/443)

Only one program can listen on ports 80 and 443. If ToloLink's nginx runs on the same VPS,
one of the two proxies must sit behind the other:

**A. Caddy stays in front (keeps automatic certificates for both).** Move ToloLink's nginx
to a local port, e.g. `listen 127.0.0.1:8081;` with no TLS, and add its domain to
`deploy/vps/Caddyfile`:

```
tolink.example.com {
	reverse_proxy host.docker.internal:8081
}
```

and give the caddy service `extra_hosts: ["host.docker.internal:host-gateway"]` in
`compose.yaml` (if ToloLink's nginx is a container, put it on the same Docker network and
proxy to its service name instead). ToloLink's own certbot setup is then no longer needed.

**B. ToloLink's nginx stays in front.** Remove the `caddy` service, publish the web
container on a local port only (`ports: ["127.0.0.1:8090:80"]` under `web`), and add a
server block to ToloLink's nginx with its certificate (certbot):

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name pages.example.com;
    ssl_certificate     /etc/letsencrypt/live/pages.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/pages.example.com/privkey.pem;
    location / {
        proxy_pass http://127.0.0.1:8090;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Either way `deploy.sh` works unchanged; with B, its final `https://<domain>/healthz` check
goes through ToloLink's nginx.

## Test over WireGuard (no domain, no TLS)

To look at the editor and some pages on the VPS before any domain or ToloLink integration,
run a separate copy that listens only on the server's WireGuard address. It uses its own
compose project (`tololink-pages-test`), folder and volume, publishes nothing on 80/443 and
leaves ToloLink alone. The laptop deploys it over normal SSH; the browser reaches it through
the tunnel.

```
laptop ──ssh──> VPS: docker compose (web on <wg ip>:8090, renderer for the sample pages)
laptop ──wg tunnel──> http://<wg ip>:8090/
```

**Once, on the server** (skip what is already there): Docker with the compose plugin and a
GHCR login, as in steps 2 and 3 above (`curl -fsSL https://get.docker.com | sh`, then
`docker login ghcr.io` with a `read:packages` token). The SSH user must be able to run
`docker`: root, in the `docker` group, or with sudo. For sudo, deploy with `DEPLOY_SUDO=1`
(the script asks for your sudo password) and log in to GHCR as root:
`ssh -t <server> sudo docker login ghcr.io -u lealemseyoum`. No firewall change is needed: the port is bound
to the WireGuard address only.

**Once, on the laptop:**

```sh
cp deploy/vps/deploy.env.example deploy/vps/deploy.env
# DEPLOY_HOST=<the VPS's public IP or SSH alias>  DEPLOY_USER=<your SSH user>
```

**Deploy (and redeploy after each merge to `main`):**

```sh
deploy/vps/deploy-wg-test.sh              # latest build of main; or a release: ... 0.3.0
DEPLOY_SUDO=1 deploy/vps/deploy-wg-test.sh  # if docker needs sudo on the server
```

The script finds the server's WireGuard IPv4 address by itself (`ip -4 addr show type
wireguard`), checks that port 8090 is free, starts nginx on `<wg ip>:8090`, publishes the
sample pages and prints the URLs:

| What | URL |
|---|---|
| Editor | `http://<wg ip>:8090/` |
| Link-in-bio | `http://<wg ip>:8090/p/link-in-bio-basic` |
| Business card | `http://<wg ip>:8090/p/business-card` |
| Products | `http://<wg ip>:8090/p/products` |
| Campaign | `http://<wg ip>:8090/p/campaign` |
| Amharic | `http://<wg ip>:8090/p/amharic` |

Options: `PAGES_PORT=8095 deploy/vps/deploy-wg-test.sh` if 8090 is taken, `WG_IP=10.0.0.1`
if the server has several WireGuard interfaces (the first is used, and the address is kept
in `~/tololink-pages-test/.env` for later runs). To find the address yourself:
`ssh <server> ip -4 addr show type wireguard`, or `wg show` and the `Address` in
`/etc/wireguard/wg0.conf`.

The sample pages use the fixtures in `packages/fixtures` and send no analytics beacons. Their
images point at tolink.et and may not load; the layout, fonts and styles are served by this
copy. If the tunnel is down, nothing answers; that is expected.

**After a VPS reboot:** Docker binds the port only if the WireGuard interface is up when the
container starts. If the page stops answering after a reboot, run the script again.

**Remove it:** `deploy/vps/deploy-wg-test.sh down` (stops it and deletes its pages volume).

## Each release

```sh
deploy/vps/deploy.sh <version>
```

The script copies `compose.yaml` and `Caddyfile` to the server, sets `PAGES_TAG` in `.env`,
pulls the images, restarts what changed, waits for nginx's health check and checks
`https://<domain>/healthz`. Published pages live in the volume and stay up across releases.

**Roll back:** `deploy/vps/deploy.sh <previous version>`.

**Republish after a renderer change:** pages keep the HTML of the release that rendered
them, and the stylesheet they link stays on the volume. The host republishes from its stored
documents when it wants the new rendering ([docs/rendering.md](../docs/rendering.md)).

## Using the renderer on the server

Here the renderer runs as a command-line tool; each command is one short container (a host
such as ToloLink runs it as a service with `serve` instead):

```sh
cd /opt/tololink-pages
docker compose run --rm -T renderer catalog
docker compose run --rm -T renderer publish < publish-input.json
docker compose run --rm -T renderer unpublish main my-page
```

The input format is the `publish` contract in the main [README](../README.md#contract).

## Operations

```sh
cd /opt/tololink-pages
docker compose ps                       # status
docker compose logs -f web caddy        # logs
docker compose restart web              # restart nginx
```

**Backups.** The pages volume is a cache the host can rebuild by republishing, but a copy
saves time:

```sh
docker run --rm -v tololink-pages_pages:/srv/pages:ro -v "$PWD":/backup alpine \
  tar czf /backup/pages-$(date +%F).tar.gz -C /srv/pages .
```

**Updates.** `apt upgrade` updates Docker; `docker compose pull caddy && docker compose up -d`
updates Caddy.
