# syntax=docker/dockerfile:1

# Thereminen: container image for thereminen.app.spacify.se.
#   - dependencies come from bun.lock (`bun install --frozen-lockfile`).
#   - serve.mjs runs under Bun: static files, the SSR handler, and /native, the bundle the
#     Android app pulls its live updates from.
# Targets: runtime (default), dev (Vite with hot reload).

ARG NODE_VERSION=22
ARG BUN_VERSION=1

FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION}-slim AS bun

# Node next to Bun on purpose: vite and the build scripts run on Node. Built on the builder's
# native platform; the output is platform-independent JS.
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-bookworm-slim AS deps
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
RUN ln -s /usr/local/bin/bun /usr/local/bin/bunx
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile

FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 8080
CMD ["bun", "run", "dev", "--host", "0.0.0.0", "--port", "8080"]

FROM deps AS build
COPY . .
# The live-update bundle first, because both builds write .output/.
RUN bun run build:native-update
RUN bun run build:prod

FROM oven/bun:${BUN_VERSION}-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
COPY --from=build --chown=bun:bun /app/.output ./.output
COPY --from=build --chown=bun:bun /app/native-bundle ./native-bundle
COPY --chown=bun:bun serve.mjs ./
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["bun", "serve.mjs"]
