#!/bin/bash
set -euo pipefail

target="${1:?Usage: plugins-changed.sh <commit> [deployed commit...]}"
shift

if [ "$#" -eq 0 ]; then
    echo true
    exit 0
fi

for deployed in "$@"; do
    git rev-parse --verify --quiet "$deployed^{commit}" > /dev/null || {
        printf 'The deployed commit %s is not in this repository.\n' "$deployed" >&2
        exit 1
    }
    if ! git diff --quiet "$deployed" "$target" -- .wordpress/plugins; then
        echo true
        exit 0
    fi
done

echo false
