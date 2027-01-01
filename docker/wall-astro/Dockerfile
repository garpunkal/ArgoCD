# Multi-stage build for wall-astro (Astro 7 SSR with @astrojs/node + sharp).
# Built directly from the read-only wall-astro submodule with zero changes to that repo.
# Runtime wraps entry.mjs with badge-proxy.mjs to inject the shared /env-badge.js widget.
FROM node:26-slim AS builder
WORKDIR /app

COPY sites/wall-astro/package.json sites/wall-astro/package-lock.json ./
RUN npm ci

COPY sites/wall-astro/ ./
RUN npm run build

FROM node:26-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

COPY sites/wall-astro/package.json sites/wall-astro/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

COPY --chown=node:node --from=builder /app/dist ./dist
COPY --chown=node:node docker/wall-astro/badge-proxy.mjs ./badge-proxy.mjs
COPY --chown=node:node docker/wall-astro/message.txt ./message.txt

USER node
EXPOSE 4321
CMD ["node", "./badge-proxy.mjs"]
