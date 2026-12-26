# syntax=docker/dockerfile:1.24

FROM oven/bun:1.5.0-slim AS packages
WORKDIR /shop
COPY --parents package.json bun.lock bunfig.toml apps/*/package.json packages/*/package.json ./
RUN --mount=type=cache,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile --production --filter @minomarkt/render

FROM oven/bun:1.5.0-slim AS render
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        chromium \
        fonts-liberation \
        fonts-noto-color-emoji \
        tini \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /shop
ENV NODE_ENV=production \
    CHROMIUM_PATH=/usr/bin/chromium \
    RENDER_PORT=4000 \
    SHOP_PROGRAM=render
COPY --from=packages /shop ./
COPY tsconfig.json ./
COPY infra/docker/health.sh ./infra/docker/
COPY packages/shared/src ./packages/shared/src
COPY packages/observing/src ./packages/observing/src
COPY apps/render/instrument.ts apps/render/tsconfig.json ./apps/render/
COPY apps/render/src ./apps/render/src
COPY apps/render/watch ./apps/render/watch
ARG SHOP_COMMIT
RUN test -n "$SHOP_COMMIT"
ENV SHOP_COMMIT=$SHOP_COMMIT
LABEL org.opencontainers.image.title="Minomarkt render" \
    org.opencontainers.image.description="Makes PDF files and images from pages of the shop" \
    org.opencontainers.image.source=https://github.com/SadraShameli/Minomarkt.nl \
    org.opencontainers.image.url=https://github.com/SadraShameli/Minomarkt.nl \
    org.opencontainers.image.version=$SHOP_COMMIT \
    org.opencontainers.image.revision=$SHOP_COMMIT
USER bun
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=1m --start-interval=2s --retries=3 \
    CMD ["infra/docker/health.sh"]
ENTRYPOINT ["tini", "--"]
CMD ["bun", "--preload", "./apps/render/instrument.ts", "apps/render/src/server.ts"]
