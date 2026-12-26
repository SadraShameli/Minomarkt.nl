#!/usr/bin/env bash
set -Eeuo pipefail

if [ "${COPIES_LOCKED:-}" != yes ]; then
    exec env COPIES_LOCKED=yes flock --close --wait 3000 --conflict-exit-code 75 \
        "$COPIES_FOLDER/lock" "$0" "$@"
fi

fail() {
    printf '%s\n' "$1" >&2
    exit 1
}

make_store_once() {
    local status=0
    restic cat config >/dev/null || status=$?
    case $status in
        0) restic unlock ;;
        10) restic init ;;
        *) exit "$status" ;;
    esac
}

save() {
    make_store_once
    cd "$PHOTOS_FOLDER"
    if [ -z "$(find . -type f -print -quit)" ] && [ "$(restic snapshots --json --latest 1)" != '[]' ]; then
        fail 'The photo disk is empty, but an earlier copy has photos'
    fi
    restic backup .
    if [ "$(date -u +%H)" = 03 ]; then
        restic forget --keep-within 33d --prune --max-unused 0
        restic check
    fi
}

put_back() {
    restic restore "latest:$PHOTOS_FOLDER" --target "$PHOTOS_FOLDER"
}

mountpoint --quiet "$PHOTOS_FOLDER" || fail 'The photo disk is not there'

case "${1:-}" in
    save) save ;;
    put-back) put_back ;;
    *) fail 'Use: photos.sh save or photos.sh put-back' ;;
esac
