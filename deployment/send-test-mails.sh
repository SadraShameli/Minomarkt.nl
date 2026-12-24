#!/bin/sh
set -eu

directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
compose="$directory/../docker/development/compose.sh"
host="${MAIL_HOST:-minomarkt}"
root="${MAIL_ROOT:-domains/minomarkt.nl/public_html}"
to="${1:?Usage: send-test-mails.sh <address> [mail,mail]}"
only="${2:-}"

mails=$(mktemp)
trap 'rm -f "$mails"' EXIT

"$compose" exec -T wordpress wp mino mail test --to="$to" --only="$only" --export > "$mails"

relay=$(tail -n +4 "$directory/mail-relay.php" | base64 | tr -d '\n')
ssh "$host" "cd $root && wp eval \"\$(echo $relay | base64 -d)\"" < "$mails"
