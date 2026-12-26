#!/bin/bash
set -euo pipefail
umask 077

domain="${1:?Usage: restore-database.sh <domain> <backup file> [again]}"
file="${2:?Usage: restore-database.sh <domain> <backup file> [again]}"
repeat="${3:-}"
site="$HOME/domains/$domain/public_html"
folder="$HOME/backups/$domain"
backup="$folder/$file"
copy="$folder/before-restore-$(date -u +%Y%m%d-%H%M%S).gz"
partial="$folder/before-restore.partial"
errors="$folder/before-restore.errors"
unfinished="$folder/.unfinished-restore"
imported="$folder/.imported-restore"
finished="$folder/restores.txt"
pause="$site/wp-content/mu-plugins/0-pause.php"
quiet_seconds="${MINO_QUIET_SECONDS:-90}"
state='The database was not changed.'

database() {
    php -d disable_functions= /usr/local/bin/wp-cli-2.12.0.phar --path="$site" db "$@"
}

wait_for_jobs() {
    local tries
    for tries in {1..60}; do
        pgrep -u "$(id -u)" -f '/usr/local/bin/wp' > /dev/null || return 0
        [ "$tries" -gt 1 ] || printf 'A job of WP-CLI still runs. Waiting at most five minutes more.\n'
        sleep 5
    done
    printf 'A job of WP-CLI does not end. Stop it first.\n' >&2
    return 1
}

if ! gzip -dc "$backup" | tail -n 5 | grep 'Dump completed' > /dev/null; then
    printf 'This backup is missing or incomplete: %s. Nothing was changed.\n' "$backup" >&2
    exit 1
fi
if [ -e "$folder/.closed-for-move" ] || grep -qs 'closed for the move' "$pause"; then
    printf 'The shop is closed for the move to the new shop, and this would open it: new orders would be lost. Open it with open-old.sh first. Nothing was changed.\n' >&2
    exit 1
fi
exec 9> "$folder/.busy"
if ! flock -n 9; then
    printf 'An earlier run still works on the server, also when its connection was cut. This run changed nothing. Wait a minute, look at the shop, and run this again.\n' >&2
    exit 1
fi
if [ "$repeat" != again ] && [ -n "$(find "$folder" -maxdepth 1 -name restores.txt -mmin -30)" ]; then
    printf 'A restore finished less than 30 minutes ago. Nothing was changed.\n%s\nTo restore once more, add the word again after the file name.\n' "$(tail -n 1 "$finished")" >&2
    exit 1
fi
trap 'printf "Stopped halfway. The shop stays closed. %s\nOpening it by hand needs two files removed: %s and %s\n" "$state" "$site/.maintenance" "$pause" >&2' ERR

cd "$site"
[ -e "$pause" ] || rm -f "$unfinished" "$imported"
printf '<?php $upgrading = %d;\n' "$((4102444800 + RANDOM * 32768 + RANDOM))" > .maintenance
printf '%s\n' '<?php' "if (PHP_SAPI === 'cli' && getenv('MINO_RESTORE') !== '1') {" "    fwrite(STDERR, 'Paused while the database is restored.' . PHP_EOL);" "    exit(1);" '}' > "$pause"
printf 'The shop is closed. Waiting %s seconds until all running work has ended.\n' "$quiet_seconds"
sleep "$quiet_seconds"
wait_for_jobs

database export - --single-transaction --quick --add-drop-table < /dev/null | gzip > "$partial"
gzip -dc "$partial" | tail -n 5 | grep 'Dump completed' > /dev/null
mv "$partial" "$copy"
newest="$copy"
for earlier in "$unfinished" "$imported"; do
    if [ -s "$earlier" ]; then
        newest=$(cat "$earlier")
    fi
done
printf '%s\n' "$newest" > "$unfinished"
rm -f "$imported"
state="The database can be half restored: run this again before you open the shop. The newest data is in $newest."
printf 'Newest data saved as %s\n' "$newest"
if [ "$newest" != "$copy" ]; then
    printf 'That is the copy of an earlier restore that stopped halfway. The data of this moment is in %s\n' "$copy"
fi

if ! gzip -dc "$backup" | database import - 2> "$errors"; then
    grep -a '^ERROR' "$errors" | sed 's/ near .*//' >&2 || true
    rm -f "$errors"
    false
fi
rm -f "$errors"
mv "$unfinished" "$imported"
state="The backup is in the database. The data of before is in $newest."
MINO_RESTORE=1 wp cache flush < /dev/null
printf '%s UTC: %s put back. Newest data of before: %s\n' "$(date -u +%F\ %T)" "$file" "$newest" >> "$finished"
rm "$pause" "$imported" .maintenance
trap - ERR

printf 'The data of %s is back and the shop is open. Orders made after it are only in %s.\nAll restores until now:\n%s\n' "$file" "$newest" "$(cat "$finished")"
wp litespeed-purge all < /dev/null || printf 'The shop is open, but the page cache was not emptied. Do that in wp-admin under LiteSpeed Cache.\n' >&2
