#!/bin/bash
set -euo pipefail
umask 077

domain="${1:?Usage: backup-database.sh <domain> <revision>}"
revision="${2:?Usage: backup-database.sh <domain> <revision>}"
keep=5
days=14
folder="$HOME/backups/$domain"
backup="$folder/$(date -u +%Y%m%d-%H%M%S)-${revision:0:12}.sql.gz"
partial="$backup.partial"

mkdir -p "$folder"
trap 'rm -f "$partial"' EXIT

php -d disable_functions= /usr/local/bin/wp-cli-2.12.0.phar --path="$HOME/domains/$domain/public_html" \
    db export - --single-transaction --quick --add-drop-table < /dev/null | gzip > "$partial"
gzip -dc "$partial" | tail -n 5 | grep 'Dump completed' > /dev/null
mv "$partial" "$backup"

find "$folder" -maxdepth 1 -type f -name '*.sql.gz' | sort -r | tail -n "+$((keep + 1))" | while IFS= read -r old; do
    find "$old" -mtime "+$days" -exec rm -f -- {} +
done

printf 'Database saved as %s (%s)\n' "$backup" "$(du -h "$backup" | cut -f1)"
