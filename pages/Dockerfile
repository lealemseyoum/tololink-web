# syntax=docker/dockerfile:1
#
# The one server-side piece of Pages, released by tololink-web (.github/workflows/release.yml):
#   docker build -t tololink-web-renderer .
# Node: the engine (CLI, or `serve`: the HTTP API ToloLink's backend publishes through). It writes
# published pages as static files to /srv/pages; host nginx serves them. The image also carries
# that nginx config with this release's CSP hash filled in (/app/nginx/pages-site.conf), which
# ToloLink's deploy installs. The editor is not here: the dashboard bundles it.

ARG NODE_VERSION=22

# ---- build: install the workspace and build every package ----------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /src
# Dependencies first, so this layer is reused while only source files change.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .nvmrc ./
COPY packages/core/package.json packages/core/
COPY packages/blocks/package.json packages/blocks/
COPY packages/fixtures/package.json packages/fixtures/
COPY packages/editor-plugin/package.json packages/editor-plugin/
COPY apps/renderer/package.json apps/renderer/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @tololink-pages/renderer build
# The published pages' inline script hash, for the Content-Security-Policy nginx sends.
RUN node --input-type=module -e "import { PAGE_SCRIPT_CSP_HASH } from '/src/apps/renderer/dist/index.js'; process.stdout.write(PAGE_SCRIPT_CSP_HASH)" > /script-hash
# A self-contained copy of the renderer with production dependencies only.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @tololink-pages/renderer deploy --prod --legacy /renderer \
 && rm -rf /renderer/dist && cp -r apps/renderer/dist /renderer/dist

# ---- renderer: the engine (node dist/cli.js <command>; `serve` runs the HTTP API on 8090) --
FROM node:${NODE_VERSION}-bookworm-slim AS renderer
ARG PAGES_VERSION=dev
ENV NODE_ENV=production \
    PAGES_ROOT=/srv/pages \
    PAGES_RENDER_BUILD=${PAGES_VERSION}
WORKDIR /app
COPY --from=build /renderer /app
# Host nginx's config for the published pages, with the inline script's CSP hash of this build.
COPY deploy/nginx/pages-site.conf /app/nginx/pages-site.conf
COPY --from=build /script-hash /tmp/script-hash
RUN sed -i "s#@SCRIPT_HASH@#$(cat /tmp/script-hash)#g" /app/nginx/pages-site.conf && rm /tmp/script-hash
# uid 1000 (node) owns the volume; nginx only reads it.
RUN mkdir -p /srv/pages && chown node:node /srv/pages
USER node
VOLUME /srv/pages
# Only used by `serve`; keep it on an internal network (see docs/embedding.md).
EXPOSE 8090
ENTRYPOINT ["node", "/app/dist/cli.js"]
CMD ["catalog"]
LABEL org.opencontainers.image.title="tololink-web-renderer" \
      org.opencontainers.image.description="ToloLink Pages renderer: publishes page documents as static files (CLI, or an HTTP API with serve)."
