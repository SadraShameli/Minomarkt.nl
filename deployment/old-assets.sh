#!/bin/bash
set -euo pipefail

domain="${1:?Usage: old-assets.sh <domain> <mark|clean>}"
action="${2:?Usage: old-assets.sh <domain> <mark|clean>}"
days=30
build="$HOME/domains/$domain/public_html/wp-content/themes/minomarkt/dist"

if [ ! -f "$build/manifest.json" ]; then
    printf 'There is no build in %s.\n' "$build" >&2
    [ "$action" = mark ]
    exit
fi

current=$(grep -oE '"assets/[^"/]+"' "$build/manifest.json" | tr -d '"' | sort -u)
[ -n "$current" ]

case "$action" in
    mark)
        printf '%s\n' "$current" | while IFS= read -r file; do
            touch -c -- "$build/$file"
        done
        printf 'Marked %d files of the live build.\n' "$(printf '%s\n' "$current" | wc -l)"
        ;;
    clean)
        old=$(cd "$build" && find assets -type f -mtime "+$days" | sort | comm -23 - <(printf '%s\n' "$current"))
        printf '%s' "$old" | while IFS= read -r file || [ -n "$file" ]; do
            rm -f -- "$build/$file"
        done
        printf 'Removed %d files that no build used for %d days.\n' "$(printf '%s' "$old" | grep -c '' || true)" "$days"
        ;;
    *)
        printf 'Unknown action: %s\n' "$action" >&2
        exit 1
        ;;
esac
