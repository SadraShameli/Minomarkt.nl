#!/usr/bin/env bash
set -Eeuo pipefail

if [ "${COPIES_LOCKED:-}" != yes ]; then
    exec env COPIES_LOCKED=yes flock --close --wait 3000 --conflict-exit-code 75 \
        "$COPIES_FOLDER/lock" "$0" "$@"
fi

readonly MINUTES_UNTIL_SAVED=180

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
    if [ -z "$(find . -type f -print -quit)" ]; then
        [ "$(restic snapshots --json --latest 1)" = '[]' ] ||
            fail 'The photo disk is empty, but an earlier copy has photos'
        printf 'There is no photo yet, so there is nothing to save\n'
        return
    fi
    restic backup .
    if [ "$(date -u +%H)" = 03 ]; then
        restic forget --keep-within 30d --prune --max-unused 0
        restic check
    fi
}

put_back() {
    restic restore latest --target "$PHOTOS_FOLDER"
}

list_photos() {
    (cd "$1" && shift && find . -type f "$@" -exec cksum {} +) | LC_ALL=C sort
}

try_out() {
    local missing
    if [ "$(restic snapshots --json --latest 1)" != '[]' ]; then
        restic restore latest --target "$1"
    fi
    mkdir -p "$1"
    missing=$(LC_ALL=C comm -23 <(list_photos "$PHOTOS_FOLDER" -mmin "+$MINUTES_UNTIL_SAVED") <(list_photos "$1") | wc -l)
    [ "$missing" -eq 0 ] || fail "$((missing)) photos are missing or different in the newest copy"
}

mountpoint --quiet "$PHOTOS_FOLDER" || fail 'The photo disk is not there'

case "${1:-}" in
    save) save ;;
    put-back) put_back ;;
    try-out) try_out "${2:?The folder is missing}" ;;
    *) fail 'Use: photos.sh save, photos.sh put-back or photos.sh try-out <folder>' ;;
esac
