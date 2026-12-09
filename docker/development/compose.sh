#!/bin/sh
set -eu

script_directory=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
project_directory=$(CDPATH= cd -- "$script_directory/../.." && pwd)

php "$script_directory/environment.php" ensure
set -a
. "$project_directory/.env.development.local"
set +a

case "${1:-}" in
    up|start|restart) php "$script_directory/network.php" ;;
esac

MINOMARKT_LOOPBACK_ADDRESS=$(php "$script_directory/environment.php" loopback-address)
MINOMARKT_DEV_HOST=$(php "$script_directory/environment.php" site-host)
MINOMARKT_DEV_URL=$(php "$script_directory/environment.php" site-url)
MINOMARKT_LOCAL_AUTH_ORIGIN=$(php "$script_directory/environment.php" http-url)
MINOMARKT_VITE_PATH=$(php "$script_directory/environment.php" vite-path)
MINOMARKT_TLS_KEY_FILE=$(php "$script_directory/tls.php" key)
MINOMARKT_TLS_CERT_FILE=$(php "$script_directory/tls.php" certificate)
MINOMARKT_TLS_REVISION=$(php "$script_directory/tls.php" fingerprint)
export MINOMARKT_LOOPBACK_ADDRESS MINOMARKT_DEV_HOST MINOMARKT_DEV_URL MINOMARKT_LOCAL_AUTH_ORIGIN MINOMARKT_VITE_PATH MINOMARKT_TLS_KEY_FILE MINOMARKT_TLS_CERT_FILE MINOMARKT_TLS_REVISION

if [ -z "${OBJECTCACHE_TOKEN:-}" ]; then
    OBJECTCACHE_TOKEN=$(php "$script_directory/object-cache-token.php")
    export OBJECTCACHE_TOKEN
fi

if [ "$(uname -s)" = Linux ]; then
    set -- -f "$script_directory/../compose.loopback.yaml" "$@"
fi

exec docker compose --project-name minomarkt \
    --env-file "$project_directory/.env" \
    --env-file "$project_directory/.env.development.local" \
    -f "$script_directory/../compose.development.yaml" "$@"
