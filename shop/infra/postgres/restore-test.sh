#!/usr/bin/env bash
set -Eeuo pipefail

if [ "${COPIES_LOCKED:-}" != yes ]; then
    exec env COPIES_LOCKED=yes flock --close --wait 3000 --conflict-exit-code 75 \
        "$COPIES_FOLDER/lock" "$0" "$@"
fi

readonly LIVE_PORT=5432
readonly SCRATCH_PORT=5433
readonly LONGEST_WAIT=3600
readonly ROOM_FOR_CHANGES=$((4 * 1024 ** 3))

scratch=$(dirname "$(dirname "$PGDATA")")/restore-test
started=$(date -u +%s)
point=restore-test-$started
differences=''

fail() {
    printf '%s\n' "$1" >&2
    exit 1
}

ask() {
    gosu postgres psql --no-psqlrc --set=ON_ERROR_STOP=1 --quiet --tuples-only --no-align "$@"
}

compare() {
    gosu postgres bun /usr/local/share/shop/compare.ts "$@"
}

read_scratch_program() {
    local program
    [ -s "$scratch/data/postmaster.pid" ] || return 0
    program=$(head -n 1 "$scratch/data/postmaster.pid")
    if [ "$(readlink "/proc/$program/cwd")" = "$scratch/data" ]; then
        printf '%s' "$program"
    fi
}

clear_scratch() {
    local program
    program=$(read_scratch_program)
    if [ -n "$program" ]; then
        kill -INT "$program"
        timeout 60 tail --pid="$program" --follow /dev/null || kill -QUIT "$program"
    fi
    rm -rf "$scratch"
}

finish() {
    local status=$?
    local good=false
    trap - EXIT
    if [ "$status" -ne 0 ] && [ -s "$scratch/log" ]; then
        tail -n 20 "$scratch/log" >&2
    fi
    clear_scratch || status=1
    [ "$status" -ne 0 ] || good=true
    ask --dbname=monitor \
        --set=started="$started" \
        --set=seconds="$(($(date -u +%s) - started))" \
        --set=good="$good" \
        --set=differences="$differences" <<'SQL' || status=1
INSERT INTO monitor.restore_test (started_at, seconds, good, differences)
VALUES (
    to_timestamp(:started),
    :seconds,
    :'good',
    coalesce(string_to_array(nullif(:'differences', ''), E'\n'), '{}')
);
SQL
    exit "$status"
}

trap finish EXIT
trap 'exit 1' HUP INT TERM

clear_scratch
gosu postgres mkdir -m 700 "$scratch" "$scratch"/{data,socket,spool,lock}

size=$(ask --dbname=postgres --command='SELECT sum(pg_database_size(oid))::bigint FROM pg_database')
photos=$(du --summarize --block-size=1 "$PHOTOS_FOLDER" | cut -f 1)
free=$(df --output=avail --block-size=1 "$scratch" | tail -n 1)
[ "$free" -gt $((2 * size + photos + ROOM_FOR_CHANGES)) ] || fail 'The disk has no room for a second database and the photos'

compare read "$LIVE_PORT" >"$scratch/before.json"
ask --dbname=postgres --set=point="$point" >/dev/null <<<"SELECT pg_create_restore_point(:'point');"
compare read "$LIVE_PORT" >"$scratch/after.json"
gosu postgres pgbackrest check

export PGBACKREST_SPOOL_PATH=$scratch/spool
gosu postgres pgbackrest \
    --pg1-path="$scratch/data" \
    --lock-path="$scratch/lock" \
    --archive-mode=off \
    --type=name \
    --target="$point" \
    --target-action=promote \
    restore

gosu postgres pg_ctl start \
    --pgdata="$scratch/data" \
    --log="$scratch/log" \
    --wait \
    --timeout="$LONGEST_WAIT" \
    --options="-c config_file=/etc/postgresql/postgresql.conf \
        -c listen_addresses=127.0.0.1 \
        -c port=$SCRATCH_PORT \
        -c unix_socket_directories=$scratch/socket \
        -c shared_buffers=64MB \
        -c archive_mode=off"

until [ "$(ask --host="$scratch/socket" --port="$SCRATCH_PORT" --dbname=postgres \
    --command='SELECT pg_is_in_recovery()')" = f ]; do
    [ -n "$(read_scratch_program)" ] || fail 'The copy stopped before its last change'
    [ $(($(date -u +%s) - started)) -lt "$LONGEST_WAIT" ] || fail 'The copy was not ready in time'
    sleep 2
done

compare read "$SCRATCH_PORT" >"$scratch/restored.json"
differences=$(compare compare "$scratch/before.json" "$scratch/after.json" "$scratch/restored.json")
[ -z "$differences" ] || fail "The copy differs from the live database:
$differences"

differences='photos'
photos.sh try-out "$scratch/photos"
differences=''
