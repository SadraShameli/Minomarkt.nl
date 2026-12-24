#!/bin/bash
set -euo pipefail
umask 077

domain="${1:?Usage: keep-version.sh <domain> <name>}"
name="${2:?Usage: keep-version.sh <domain> <name>}"
content="$HOME/domains/$domain/public_html/wp-content"
copy="$HOME/backups/$domain/version-$name"

if [ -e "$copy" ]; then
    printf 'There is a copy already: %s. Look at it before you remove it.\n' "$copy" >&2
    exit 1
fi

rm -rf -- "$copy.partial"
mkdir -p "$copy.partial"
cp -a "$content/plugins" "$content/mu-plugins" "$copy.partial/"
cp -a "$content/themes/minomarkt" "$copy.partial/theme"
mv "$copy.partial" "$copy"

printf 'Version saved as %s (%s)\n' "$copy" "$(du -sh "$copy" | cut -f1)"
