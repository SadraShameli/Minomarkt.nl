#!/usr/bin/env bash
set -Eeuo pipefail

if [ "${COPIES_LOCKED:-}" != yes ]; then
    exec env COPIES_LOCKED=yes flock --close --wait 3000 --conflict-exit-code 75 \
        "$COPIES_FOLDER/lock" "$0" "$@"
fi

readonly DAY=86400

read_newest_whole_copy() {
    gosu postgres psql --no-psqlrc --set=ON_ERROR_STOP=1 --tuples-only --no-align --dbname=monitor <<'SQL'
SELECT coalesce(max((copy -> 'timestamp' ->> 'start')::bigint), 0)
FROM jsonb_array_elements(monitor.pgbackrest_info()) AS stanza,
    jsonb_array_elements(stanza -> 'backup') AS copy
WHERE copy ->> 'type' = 'full';
SQL
}

gosu postgres pgbackrest stanza-create
gosu postgres pgbackrest check

newest=$(read_newest_whole_copy)
age=$(($(date -u +%s) - newest))
type=incr
if [ "$age" -ge $((7 * DAY)) ] || { [ "$(date -u +%u)" = 7 ] && [ "$age" -ge "$DAY" ]; }; then
    type=full
fi

gosu postgres pgbackrest "--type=$type" backup
