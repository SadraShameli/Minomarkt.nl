#!/bin/sh
set -eu

script_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
requests=${1:-10}
parallel=${2:-3}

set -a
. "$script_directory/../../.env.development.local"
set +a

targets=$(php "$script_directory/load-targets.php")
pages=$(printf '%s\n' "$targets" | wc -l)
printf '%s\n' "$targets" | "$script_directory/compose.sh" run --rm -T load \
    --no-tui --insecure --urls-from-file \
    --connect-to minomarktnl.test:443:nginx:443 \
    -H 'Cookie: comment_author_load=1' \
    -n "$((pages * requests))" -c "$parallel" /dev/stdin
