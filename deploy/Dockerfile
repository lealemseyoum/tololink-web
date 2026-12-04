# The dashboard's static build as an image, only to ship it through ghcr.io:
# nothing runs it. On the server, tololink's deploy/prod/bin/release does
# `docker create` + `docker cp <id>:/site` into /var/www/tololink-app/releases/<version>
# and host nginx serves it.
#
#   (cd app && npm ci && npm run build) && docker build -f deploy/Dockerfile -t tololink-web:dev .
FROM scratch
COPY app/dist/spa /site
# `docker create` needs a command; it is never started.
CMD ["/none"]
