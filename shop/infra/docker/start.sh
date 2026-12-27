#!/usr/bin/env bash
set -euo pipefail

shop=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
export SHOP_PROGRAM=${1:-}
SHOP_COMMIT=$(<"$shop/version")
export SHOP_COMMIT NEXT_DEPLOYMENT_ID=$SHOP_COMMIT
preloads=(--preload "$shop/infra/docker/restart-watch.ts")

case $SHOP_PROGRAM in
    web)
        export PORT=3000
        folder=apps/web
        command=apps/web/node_modules/.bin/next
        ;;
    medusa)
        export PORT=9000 WORKER_MODE=server
        folder=apps/medusa/.medusa/server
        command=apps/medusa/node_modules/.bin/medusa
        preloads+=(--preload "$shop/$folder/instrument.mjs")
        ;;
    worker)
        export PORT=9000 WORKER_MODE=worker
        folder=apps/medusa/.medusa/server
        command=apps/medusa/node_modules/.bin/medusa
        preloads+=(--preload "$shop/$folder/instrument.mjs")
        ;;
    *)
        printf 'Start web, medusa or worker\n' >&2
        exit 1
        ;;
esac

source "$shop/infra/docker/remember.sh"
cd "$shop/$folder"
exec bun --bun "${preloads[@]}" "$shop/$command" start
