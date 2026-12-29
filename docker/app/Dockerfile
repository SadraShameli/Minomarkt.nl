# syntax=docker/dockerfile:1.24
ARG BUN_IMAGE=oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d

FROM ${BUN_IMAGE} AS manifests
WORKDIR /app
COPY --parents package.json bun.lock bunfig.toml apps/*/package.json packages/*/package.json ./

FROM manifests AS packages
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production \
        --filter @minomarkt/medusa --filter @minomarkt/web

FROM manifests AS build
ARG NEXT_PUBLIC_SENTRY_DSN
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ENV MEDUSA_DISABLE_TELEMETRY=true \
    NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile
COPY . .
RUN head=$(cat .git/HEAD 2>/dev/null || true) \
    && commit=$(cat ".git/${head#ref: }" .git/HEAD 2>/dev/null | grep --max-count=1 --extended-regexp '^[0-9a-f]{40}$' | cut -c1-12) \
    && version=$(date --utc +%Y%m%d-%H%M%S)${commit:+-$commit} \
    && printf 'NEXT_DEPLOYMENT_ID=%s\nSENTRY_RELEASE=%s\n' "$version" "$version" > apps/web/.env
RUN bun run make-files
RUN key=only-while-the-image-is-being-built \
    && address=http://build.example.test \
    && CMS_ADDRESS=$address \
    COOKIE_SECRET=$key \
    DASHBOARD_ADDRESS=$address \
    JWT_SECRET=$key \
    MEDUSA_DATABASE_URL=postgresql://build@localhost/build \
    MFA_ENCRYPTION_KEY=$key \
    NODE_ENV=production \
    PERSON_KEY=$key \
    REDIS_URL=redis://localhost \
    RENDER_URL=$address \
    SETTINGS_KEY=$key \
    SITE_ADDRESS=$address \
    SITE_KEY=$key \
    SITE_URL=$address \
    WORKER_MODE=server \
    bun run --cwd=apps/medusa build
RUN --mount=type=cache,id=minomarkt-next,sharing=locked,target=/app/apps/web/.next/cache \
    --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN \
    bun run --cwd=apps/web build
RUN test -z "$(find apps/web/.next/static -name '*.map' -print -quit)"

FROM ${BUN_IMAGE} AS medusa
WORKDIR /app
ENV MEDUSA_DISABLE_TELEMETRY=true \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    PORT=9000
COPY --link --from=packages /app ./
COPY --link --from=build /app/tsconfig.json ./
COPY --link --from=build /app/scripts ./scripts
COPY --link --from=build --exclude=**/node_modules /app/packages ./packages
COPY --link --from=build /app/apps/medusa/.medusa/server ./apps/medusa/.medusa/server
COPY --link --from=build /app/apps/web/.env /app/apps/medusa/bunfig.toml ./apps/medusa/.medusa/server/
COPY --link --from=build --exclude=**/node_modules --exclude=**/.next /app/apps/web ./apps/web
RUN install --directory --owner=bun --group=bun /media
USER bun
WORKDIR /app/apps/medusa/.medusa/server
EXPOSE 9000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/9000 && printf 'GET /health HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["bun", "--bun", "--preload", "./instrument.mjs", "/app/apps/medusa/node_modules/.bin/medusa", "start"]

FROM ${BUN_IMAGE} AS web
WORKDIR /app
ENV HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    PORT=3000
COPY --link --from=build /app/apps/web/.env ./.env
COPY --link --from=build /app/apps/web/.next/site ./site
COPY --link --from=build --parents /app/node_modules/.bun/@img+sharp-* /
RUN install --directory --owner=bun --group=bun /app/cache /media
USER bun
EXPOSE 3000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/3000 && printf 'GET /robots.txt HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["./site"]
