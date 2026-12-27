state=${SHOP_STATE:-/tmp/shop}
mkdir -p "$state"
rm -f "$state/alive" "$state/failures"
printf 'PROGRAM_ID=%s\nPORT=%s\nSHOP_PROGRAM=%s\n' \
    "$$" "${PORT:-}" "$SHOP_PROGRAM" >"$state/program"
