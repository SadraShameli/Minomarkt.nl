#!/bin/sh
set -eu

if [ "${#GF_SECURITY_ADMIN_PASSWORD}" -lt 12 ]; then
    echo 'Set MINO_GRAFANA_PASSWORD to at least 12 characters.' >&2
    exit 1
fi

exec /run.sh
