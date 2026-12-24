#!/bin/bash
set -euo pipefail

domain="${1:?Usage: go-back.sh <domain> <name> [script to run before opening]}"
name="${2:?Usage: go-back.sh <domain> <name> [script to run before opening]}"
script="${3:-}"
site="$HOME/domains/$domain/public_html"
copy="$HOME/backups/$domain/version-$name"

for needed in "$copy/theme/functions.php" "$copy/plugins/woocommerce/woocommerce.php" "$copy/mu-plugins" ${script:+"$script"}; do
    if [ ! -e "$needed" ]; then
        printf 'Missing: %s. Nothing was changed.\n' "$needed" >&2
        exit 1
    fi
done
trap 'printf "Stopped halfway. The shop stays closed. Repair the line above and run this again.\n" >&2' ERR

cd "$site"
printf '<?php $upgrading = %d;\n' "$((4102444800 + RANDOM * 32768 + RANDOM))" > .maintenance
rsync -a --delete "$copy/theme/" wp-content/themes/minomarkt/
rsync -a --delete "$copy/plugins/" wp-content/plugins/
rsync -a --delete --exclude=/object-cache-pro/ --exclude=/object-cache-pro.php "$copy/mu-plugins/" wp-content/mu-plugins/
rm -f "$HOME/domains/$domain/.deployed-revision"

if [ -n "$script" ]; then
    wp eval-file "$script" uitvoeren < /dev/null
fi
wp cache flush < /dev/null
curl --silent --max-time 30 --output /dev/null "https://$domain/?mino-back=$(date +%s)" || printf 'The closed page did not answer, so the PHP code cache was not emptied.\n' >&2
rm .maintenance
wp litespeed-purge all < /dev/null

printf 'The shop is open with version %s.\n' "$name"
