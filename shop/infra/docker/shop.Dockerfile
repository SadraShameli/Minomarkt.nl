# syntax=docker/dockerfile:1.24

FROM oven/bun:1.5.0-slim AS manifests
WORKDIR /shop
ENV MEDUSA_DISABLE_TELEMETRY=true \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1
COPY --parents package.json bun.lock bunfig.toml apps/*/package.json packages/*/package.json ./

FROM manifests AS packages
RUN --mount=type=cache,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile --production

FROM manifests AS build
RUN --mount=type=cache,target=/root/.bun/install/cache,sharing=locked \
    bun install --frozen-lockfile
COPY --exclude=**/tests . .
RUN bun run make-files
WORKDIR /shop/apps/medusa
RUN address=http://build.example.test \
    key=only-while-the-image-is-being-built \
    && NODE_ENV=production \
    WORKER_MODE=server \
    MEDUSA_DATABASE_URL=postgres://build.example.test/build \
    REDIS_URL=redis://build.example.test \
    SITE_ADDRESS=$address \
    DASHBOARD_ADDRESS=$address \
    SITE_URL=$address \
    RENDER_URL=$address \
    SITE_KEY=$key \
    SETTINGS_KEY=$key \
    PERSON_KEY=$key \
    JWT_SECRET=$key \
    COOKIE_SECRET=$key \
    MFA_ENCRYPTION_KEY=$key \
    ALTCHA_SECRET=$key \
    bun run build
WORKDIR /shop/apps/web
ARG SHOP_COMMIT
ARG SENTRY_ORG
ARG SENTRY_PROJECT
RUN --mount=type=cache,target=/shop/apps/web/.next/cache \
    --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN \
    test -n "$SHOP_COMMIT" \
    && NEXT_DEPLOYMENT_ID=$SHOP_COMMIT bun run build
RUN test -z "$(find .next/static -name '*.map')"

FROM oven/bun:1.5.0-slim AS shop
WORKDIR /shop
ENV NODE_ENV=production \
    MEDUSA_DISABLE_TELEMETRY=true \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=packages /shop ./
COPY --from=build /shop/tsconfig.json ./
COPY --from=build /shop/infra/docker ./infra/docker
COPY --from=build /shop/infra/legal ./infra/legal
COPY --from=build /shop/infra/release ./infra/release
COPY --from=build --exclude=**/node_modules /shop/packages ./packages
COPY --from=build /shop/apps/medusa/.medusa/server ./apps/medusa/.medusa/server
COPY --from=build --exclude=**/node_modules --exclude=**/.next /shop/apps/web ./apps/web
COPY --from=build --chown=bun:bun /shop/apps/web/.next ./apps/web/.next
ARG SHOP_COMMIT
ENV SHOP_COMMIT=$SHOP_COMMIT \
    NEXT_DEPLOYMENT_ID=$SHOP_COMMIT
LABEL org.opencontainers.image.title="Minomarkt shop" \
    org.opencontainers.image.description="The site, Medusa and its worker" \
    org.opencontainers.image.source=https://github.com/SadraShameli/Minomarkt.nl \
    org.opencontainers.image.url=https://github.com/SadraShameli/Minomarkt.nl \
    org.opencontainers.image.version=$SHOP_COMMIT \
    org.opencontainers.image.revision=$SHOP_COMMIT
RUN install --directory --owner=bun --group=bun /measurements /photos
USER bun
EXPOSE 3000 9000
HEALTHCHECK --interval=30s --timeout=5s --start-period=3m --start-interval=2s --retries=3 \
    CMD ["infra/docker/health.sh"]
CMD ["infra/docker/start.sh", "web"]
