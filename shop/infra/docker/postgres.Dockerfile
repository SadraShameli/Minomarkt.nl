FROM restic/restic:0.20.0 AS restic

FROM oven/bun:1.5.0-slim AS bun

FROM postgres:18.7-trixie

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        openssh-client \
        pgbackrest=2.60.2-1.pgdg13+1 \
        tini \
    && rm -rf /var/lib/apt/lists/*

COPY --from=restic /usr/bin/restic /usr/local/bin/restic
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

RUN install --directory --owner=1000 --group=1000 /photos

ENV COPIES_FOLDER=/run/copies \
    PHOTOS_FOLDER=/photos \
    PGBACKREST_STANZA=shop \
    POSTGRES_INITDB_ARGS=--wal-segsize=1 \
    RESTIC_HOST=shop \
    RESTIC_CACHE_DIR=/var/cache/restic

RUN printf '%s\n' \
    'Host *' \
    "    IdentityFile $COPIES_FOLDER/key" \
    '    IdentitiesOnly yes' \
    "    UserKnownHostsFile $COPIES_FOLDER/known_hosts" \
    '    StrictHostKeyChecking yes' \
    '    BatchMode yes' \
    '    ServerAliveInterval 60' \
    '    ServerAliveCountMax 240' \
    > /etc/ssh/ssh_config.d/copies.conf

COPY infra/postgres/postgresql.conf /etc/postgresql/postgresql.conf
COPY infra/postgres/pgbackrest.conf /etc/pgbackrest/pgbackrest.conf
COPY infra/local/databases.sql /usr/local/share/shop/databases.sql
COPY infra/restore/compare.ts /usr/local/share/shop/compare.ts
COPY --chmod=755 infra/postgres/first/ /docker-entrypoint-initdb.d/
COPY --chmod=755 infra/postgres/start.sh infra/postgres/health.sh infra/postgres/backup.sh infra/postgres/photos.sh infra/postgres/restore-test.sh /usr/local/bin/

HEALTHCHECK --interval=10s --timeout=5s --retries=6 --start-period=2h \
    CMD ["health.sh"]

ENTRYPOINT ["tini", "--", "start.sh"]
CMD ["postgres", "-c", "config_file=/etc/postgresql/postgresql.conf"]
