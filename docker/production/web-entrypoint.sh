#!/bin/sh
set -eu

envsubst '${PHP_FPM_HOST}' < /etc/nginx/nginx.conf.template > /tmp/minomarkt-nginx.conf

case "$MINOMARKT_PRIVATE" in
    true)
        printf 'allow 127.0.0.0/8;\nallow ::1;\nallow 100.64.0.0/10;\nallow fd7a:115c:a1e0::/48;\ndeny all;\n' > /tmp/minomarkt-access.conf
        ;;
    false)
        printf 'allow all;\n' > /tmp/minomarkt-access.conf
        ;;
    *)
        printf 'Invalid MINOMARKT_PRIVATE setting.\n' >&2
        exit 1
        ;;
esac

exec "$@"
