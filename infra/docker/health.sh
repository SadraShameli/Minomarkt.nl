#!/usr/bin/env bash
set -euo pipefail

state=${SHOP_STATE:-/tmp/shop}
mkdir -p "$state"
if [[ -r $state/program ]]; then
    source "$state/program"
fi

case $SHOP_PROGRAM in
    web) address=/internal/alive port=$PORT ;;
    render) address=/internal/alive port=$RENDER_PORT ;;
    medusa | worker) address=/health port=$PORT ;;
    *) exit 1 ;;
esac
host=${SITE_ADDRESS:-}
host=${host#*://}

answers_below() (
    exec 3<>"/dev/tcp/127.0.0.1/$port" \
        && printf 'GET %s HTTP/1.1\r\nHost: localhost\r\nx-site-key: %s\r\nx-forwarded-host: %s\r\nx-forwarded-proto: https\r\nConnection: close\r\n\r\n' \
            "$3" "$SITE_KEY" "${host%/}" >&3 \
        && read -r -t "$2" _ code _ <&3 \
        && [[ $code == [1-5][0-9][0-9] ]] \
        && ((code >= 200 && code < $1))
)

end_when_hanging() {
    if [[ -s $state/failures && $(<"$state/failures") == ...* && -n ${PROGRAM_ID:-} ]]; then
        kill -KILL "$PROGRAM_ID"
        exit 1
    fi
}

if [[ -e $state/alive ]]; then
    end_when_hanging
    printf . >>"$state/failures"
fi

if answers_below 201 5 "$address"; then
    if [[ $SHOP_PROGRAM == web && ! -e $state/looked ]]; then
        for page in / /producten/ /cart/ /afrekenen/; do
            if ! answers_below 400 10 "$page"; then
                printf '%s is not good\n' "$page"
                exit 1
            fi
        done
        touch "$state/looked"
    fi
    rm -f "$state/failures"
    touch "$state/alive"
    exit 0
fi

end_when_hanging
exit 1
