#!/usr/bin/env bash
set -Eeuo pipefail

readonly ROOM_FOR_CHANGES=$((2 * 1024 ** 3))

fail() {
    printf '%s\n' "$1" >&2
    exit 1
}

required=(
    POSTGRES_PASSWORD
    MEDUSA_DATABASE_PASSWORD
    PAYLOAD_DATABASE_PASSWORD
    MONITOR_DATABASE_PASSWORD
    PGBACKREST_REPO1_PATH
    PGBACKREST_REPO1_CIPHER_PASS
    PGBACKREST_REPO1_SFTP_HOST
    PGBACKREST_REPO1_SFTP_HOST_USER
    RESTIC_REPOSITORY
    RESTIC_PASSWORD
    COPIES_KEY
    COPIES_KNOWN_HOSTS
)

for name in "${required[@]}"; do
    [ -n "${!name:-}" ] || fail "The setting $name is missing"
done

mkdir -p "$COPIES_FOLDER"
(umask 077 && base64 --decode <<<"$COPIES_KEY" >"$COPIES_FOLDER/key")
printf '%s\n' "$COPIES_KNOWN_HOSTS" >"$COPIES_FOLDER/known_hosts"
chown postgres "$COPIES_FOLDER/key"

disk=$(dirname "$(dirname "$PGDATA")")
restores=$disk/restores
unfinished=$restores/unfinished

chown postgres "$disk"
gosu postgres mkdir -p "$disk/spool" "$restores"

holds_data() {
    [ -d "$PGDATA" ] && [ -n "$(ls -A "$PGDATA")" ]
}

require_room() {
    local free used
    used=$(du --summarize --block-size=1 "$PGDATA" | cut -f 1)
    free=$(df --output=avail --block-size=1 "$disk" | tail -n 1)
    [ "$free" -gt $((used + ROOM_FOR_CHANGES)) ] ||
        fail 'The disk has no room for the copy next to the old files, so nothing was changed'
}

is_ready() {
    [ "$(gosu postgres psql --no-psqlrc --host=127.0.0.1 --dbname=postgres --tuples-only --no-align \
        --command='SELECT NOT pg_is_in_recovery()' 2>/dev/null)" = t ]
}

set_passwords() {
    until is_ready; do
        sleep 2
    done
    gosu postgres psql --no-psqlrc --host=127.0.0.1 --dbname=postgres --set=ON_ERROR_STOP=1 --quiet <<'SQL'
\getenv postgres_password POSTGRES_PASSWORD
\getenv medusa_password MEDUSA_DATABASE_PASSWORD
\getenv payload_password PAYLOAD_DATABASE_PASSWORD
\getenv monitor_password MONITOR_DATABASE_PASSWORD

ALTER ROLE postgres PASSWORD :'postgres_password';
ALTER ROLE medusa PASSWORD :'medusa_password';
ALTER ROLE payload PASSWORD :'payload_password';
ALTER ROLE monitor PASSWORD :'monitor_password';
SQL
    touch "$COPIES_FOLDER/passwords-are-set"
}

put_back() {
    local target=()
    if [ -n "${RESTORE_TO:-}" ]; then
        [[ $RESTORE_TO =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}\ [0-9]{2}:[0-9]{2}:[0-9]{2}[+-][0-9]{2}$ ]] ||
            fail 'RESTORE_TO looks like 2027-01-09 21:30:00+01'
        target=(--type=time "--target=$RESTORE_TO" --target-action=promote)
    fi

    if [ ! -e "$unfinished" ] && holds_data && [ "${RESTORE_REPLACES_DATA:-}" != yes ]; then
        fail 'The disk holds data. A restore needs RESTORE_REPLACES_DATA=yes'
    fi

    gosu postgres pgbackrest --output=json info | grep '"label"' >/dev/null ||
        fail 'No copy can be read, so nothing was changed'

    if [ ! -e "$unfinished" ]; then
        if holds_data; then
            require_room
            mv "$PGDATA" "$restores/replaced-$(date -u +%Y%m%dT%H%M%SZ)"
        fi
        gosu postgres touch "$unfinished"
    fi
    mkdir -p "$PGDATA"
    find "$PGDATA" -mindepth 1 -delete
    chown postgres "$PGDATA"
    chmod 700 "$PGDATA"

    gosu postgres pgbackrest ${target[@]+"${target[@]}"} restore
    mv "$unfinished" "$restores/done-$RESTORE_ID"
}

if [ -n "${RESTORE_ID:-}" ]; then
    [[ $RESTORE_ID =~ ^[A-Za-z0-9-]{1,64}$ ]] ||
        fail 'RESTORE_ID may hold only letters, numbers and dashes'
    [ -e "$restores/done-$RESTORE_ID" ] || put_back
fi

[ ! -e "$unfinished" ] ||
    fail 'A restore did not finish. Start again with a RESTORE_ID'

rm -f "$COPIES_FOLDER/passwords-are-set"
set_passwords &
exec docker-entrypoint.sh "$@"
