# syntax=docker/dockerfile:1.24
ARG BUN_IMAGE=oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d

FROM ${BUN_IMAGE} AS packages
WORKDIR /app
COPY --parents package.json bun.lock bunfig.toml apps/*/package.json packages/*/package.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --filter @minomarkt/render

FROM ${BUN_IMAGE} AS runtime
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        chromium \
        fonts-liberation \
        fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV CHROMIUM_PATH=/usr/bin/chromium \
    NODE_ENV=production \
    RENDER_HOST=0.0.0.0 \
    RENDER_PORT=4000
COPY --link --from=packages /app ./
COPY tsconfig.json ./
COPY packages/shared/src ./packages/shared/src
COPY packages/observability/src ./packages/observability/src
COPY apps/render ./apps/render
USER bun
EXPOSE 4000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/4000 && printf 'GET /health HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["bun", "--preload", "./apps/render/instrument.ts", "apps/render/src/server.ts"]
