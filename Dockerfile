# syntax=docker/dockerfile:1
#
# Two images from one build:
#   docker build --target web      -t tololink-pages-web .       nginx: the editor at /, published pages at /p/
#   docker build --target renderer -t tololink-pages-renderer .  Node: the engine (CLI, or `serve` for the HTTP API)
# Both mount the same pages volume at /srv/pages. See deploy/README.md.

ARG NODE_VERSION=22
ARG NGINX_VERSION=1.29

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
COPY apps/editor/package.json apps/editor/
COPY apps/renderer/package.json apps/renderer/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @tololink-pages/renderer --filter @tololink-pages/editor build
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
# uid 1000 (node) owns the volume; nginx only reads it.
RUN mkdir -p /srv/pages && chown node:node /srv/pages
USER node
VOLUME /srv/pages
# Only used by `serve`; keep it on an internal network (see docs/embedding.md).
EXPOSE 8090
ENTRYPOINT ["node", "/app/dist/cli.js"]
CMD ["catalog"]
LABEL org.opencontainers.image.title="tololink-pages-renderer" \
      org.opencontainers.image.description="ToloLink Pages renderer: publishes page documents as static files (CLI, or an HTTP API with serve)."

# ---- web: nginx serving the editor and the published pages ---------------------------------
FROM nginx:${NGINX_VERSION}-alpine AS web
ENV PAGES_SITE=main
COPY deploy/docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/nginx/pages-site.conf /etc/nginx/templates/pages/site.conf.template
COPY --from=build /script-hash /tmp/script-hash
# Fill the build-time placeholders; PAGES_SITE is filled by nginx's envsubst when it starts.
RUN sed -i -e 's#@PAGES_ROOT@#/srv/pages#g' -e 's#@PAGES_SITE@#${PAGES_SITE}#g' \
        -e "s#@SCRIPT_HASH@#$(cat /tmp/script-hash)#g" /etc/nginx/templates/pages/site.conf.template \
 && rm /tmp/script-hash \
 && rm -f /etc/nginx/conf.d/default.conf \
 && mkdir -p /srv/pages && chown 1000:1000 /srv/pages
COPY --from=build /src/apps/editor/dist /usr/share/nginx/html
VOLUME /srv/pages
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --start-interval=2s CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
LABEL org.opencontainers.image.title="tololink-pages-web" \
      org.opencontainers.image.description="ToloLink Pages: the block editor and published pages, served by nginx."
