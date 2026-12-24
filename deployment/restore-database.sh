#!/bin/bash
set -euo pipefail
umask 077

domain="${1:?Usage: restore-database.sh <domain> <backup file>}"
file="${2:?Usage: restore-database.sh <domain> <backup file>}"
site="$HOME/domains/$domain/public_html"
folder="$HOME/backups/$domain"
backup="$folder/$file"
newest="$folder/before-restore-$(date -u +%Y%m%d-%H%M%S).gz"
pause="$site/wp-content/mu-plugins/0-pause.php"
quiet_seconds="${MINO_QUIET_SECONDS:-90}"

database() {
    php -d disable_functions= /usr/local/bin/wp-cli-2.12.0.phar --path="$site" db "$@"
}

if ! gzip -dc "$backup" | tail -n 5 | grep 'Dump completed' > /dev/null; then
    printf 'This backup is missing or incomplete: %s. Nothing was changed.\n' "$backup" >&2
    exit 1
fi
trap 'printf "Stopped halfway. The shop stays closed. The newest data is in %s.\n" "$newest" >&2' ERR

cd "$site"
printf '<?php $upgrading = %d;\n' "$((4102444800 + RANDOM * 32768 + RANDOM))" > .maintenance
printf '%s\n' '<?php' "if (PHP_SAPI === 'cli' && getenv('MINO_RESTORE') !== '1') {" "    fwrite(STDERR, 'Paused while the database is restored.' . PHP_EOL);" "    exit(1);" '}' > "$pause"
printf 'The shop is closed. Waiting %s seconds until all running work has ended.\n' "$quiet_seconds"
sleep "$quiet_seconds"

database export - --single-transaction --quick --add-drop-table < /dev/null | gzip > "$newest"
gzip -dc "$newest" | tail -n 5 | grep 'Dump completed' > /dev/null
printf 'Newest data saved as %s\n' "$newest"

gzip -dc "$backup" | database import -
MINO_RESTORE=1 wp cache flush < /dev/null
rm "$pause" .maintenance
wp litespeed-purge all < /dev/null

printf 'The data of %s is back and the shop is open. Orders made after it are only in %s.\n' "$file" "$newest"
