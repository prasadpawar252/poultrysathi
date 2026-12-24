# syntax=docker/dockerfile:1
# One file, three images:  --target api (also runs the worker) | --target web | --target migrate
FROM node:22.24.0-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1 npm_config_update_notifier=false npm_config_fund=false npm_config_audit=false
WORKDIR /repo

FROM base AS manifests
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

# A company network that inspects TLS can pass its certificate with: --secret id=ca,src=ca.crt
FROM manifests AS build
RUN --mount=type=cache,target=/root/.npm --mount=type=secret,id=ca,required=false NODE_EXTRA_CA_CERTS=/run/secrets/ca npm ci
COPY tsconfig.base.json* ./
COPY packages packages
COPY apps apps
RUN npm run build

FROM manifests AS api-deps
RUN --mount=type=cache,target=/root/.npm --mount=type=secret,id=ca,required=false NODE_EXTRA_CA_CERTS=/run/secrets/ca npm ci --omit=dev --omit=peer --ignore-scripts -w @ps/api -w @ps/shared && mkdir -p apps/api/node_modules packages/shared/node_modules \
  && cd node_modules && rm -rf prisma mysql2 typescript effect @electric-sql @prisma/studio-core @prisma/engines @prisma/engines-version @prisma/fetch-engine @prisma/get-platform @prisma/dev @prisma/config @prisma/query-plan-executor @prisma/streams-local
# The lines above drop the Prisma command line tool; only the release image needs it.

FROM node:22.24.0-bookworm-slim AS runtime
ENV NODE_ENV=production
# The app never installs packages at run time, so npm and its own dependencies are not shipped.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn*
WORKDIR /repo

FROM runtime AS api
COPY --from=api-deps /repo/node_modules node_modules
COPY --from=api-deps /repo/apps/api/node_modules apps/api/node_modules
COPY --from=build /repo/node_modules/.prisma node_modules/.prisma
COPY --from=build /repo/packages/shared/package.json packages/shared/package.json
COPY --from=build /repo/packages/shared/dist packages/shared/dist
COPY --from=build /repo/packages/shared/messages packages/shared/messages
COPY --from=build /repo/apps/api/package.json apps/api/package.json
COPY --from=build /repo/apps/api/dist apps/api/dist
WORKDIR /repo/apps/api
RUN mkdir -p /data && chown node:node /data
ENV STORAGE_DIR=/data
USER node
EXPOSE 4000 9464
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:4000/api/v1/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "--import", "./dist/tracing.js", "dist/main.js"]

# Runs once per release, before the new version starts.
FROM manifests AS migrate-deps
RUN --mount=type=cache,target=/root/.npm --mount=type=secret,id=ca,required=false NODE_EXTRA_CA_CERTS=/run/secrets/ca npm ci -w @ps/api

FROM runtime AS migrate
COPY --from=migrate-deps /repo/node_modules node_modules
COPY --from=build /repo/apps/api/package.json /repo/apps/api/prisma.config.ts apps/api/
COPY --from=build /repo/apps/api/prisma apps/api/prisma
COPY --from=build /repo/apps/api/dist/db apps/api/dist/db
WORKDIR /repo/apps/api
ENV HOME=/tmp
USER node
CMD ["sh", "-c", "node ../../node_modules/prisma/build/index.js migrate deploy && node dist/db/post-migrate.js"]

FROM runtime AS web
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build /repo/apps/web/public apps/web/public
WORKDIR /repo/apps/web
ENV PORT=3000 HOSTNAME=0.0.0.0 API_URL=http://api:4000
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=4s --start-period=15s CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
