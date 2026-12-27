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
if [ -e "$HOME/backups/$domain/.unfinished-restore" ] && [ -e "$site/wp-content/mu-plugins/0-pause.php" ]; then
    printf 'The database is half restored. Finish restore-database.sh first. Nothing was changed.\n' >&2
    exit 1
fi
if [ -e "$HOME/backups/$domain/.closed-for-move" ] || grep -qs 'closed for the move' "$site/wp-content/mu-plugins/0-pause.php"; then
    printf 'The shop is closed for the move to the new shop, and this would open it: new orders would be lost. Open it with open-old.sh first. Nothing was changed.\n' >&2
    exit 1
fi
exec 9> "$HOME/backups/$domain/.busy"
if ! flock -n 9; then
    printf 'An earlier run still works on the server, also when its connection was cut. This run changed nothing. Wait a minute, look at the shop, and run this again.\n' >&2
    exit 1
fi
trap 'printf "Stopped halfway. The shop stays closed. Repair the line above and run this again.\n" >&2' ERR

cd "$site"
running_visits=0
[ -f .maintenance ] || running_visits=5
printf '<?php $upgrading = %d;\n' "$((4102444800 + RANDOM * 32768 + RANDOM))" > .maintenance
sleep "$running_visits"
rsync -a --delete "$copy/theme/" wp-content/themes/minomarkt/
rsync -a --delete "$copy/plugins/" wp-content/plugins/
rsync -a --delete --exclude=/object-cache-pro/ --exclude=/object-cache-pro.php "$copy/mu-plugins/" wp-content/mu-plugins/
rm -f "$HOME/domains/$domain/.deployed-revision"

if [ -n "$script" ]; then
    wp eval-file "$script" uitvoeren < /dev/null
fi
wp cache flush < /dev/null
curl --silent --max-time 30 --output /dev/null "https://$domain/?mino-back=$(date +%s)" || printf 'The closed page did not answer, so the PHP code cache was not emptied.\n' >&2
rm -f .maintenance "$HOME/backups/$domain/.unfinished-restore" "$HOME/backups/$domain/.imported-restore"
trap - ERR

printf 'The shop is open with version %s.\n' "$name"
wp litespeed-purge all < /dev/null || printf 'The shop is open, but the page cache was not emptied. Do that in wp-admin under LiteSpeed Cache.\n' >&2
