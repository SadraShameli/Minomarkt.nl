#!/usr/bin/env bash
set -euo pipefail

if [[ -r /proc/1/environ ]]; then
    while IFS= read -r -d '' setting; do
        case $setting in
            PORT=* | SHOP_PROGRAM=*) export "${setting?}" ;;
        esac
    done </proc/1/environ
fi

case $SHOP_PROGRAM in
    web) address=/internal/alive port=$PORT ;;
    render) address=/internal/alive port=$RENDER_PORT ;;
    medusa | worker) address=/health port=$PORT ;;
    *) exit 1 ;;
esac

exec 3<>"/dev/tcp/127.0.0.1/$port"
printf 'GET %s HTTP/1.1\r\nHost: localhost\r\nx-site-key: %s\r\nConnection: close\r\n\r\n' \
    "$address" "$SITE_KEY" >&3
read -r _ code _ <&3
[[ $code == 200 ]]
