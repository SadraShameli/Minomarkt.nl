#!/bin/sh
set -eu

trap 'exit 0' TERM INT

while :; do
    wp mino schedule run --path=/usr/src/wordpress
    wp cron event run --due-now --path=/usr/src/wordpress
    sleep 60 &
    wait "$!"
done
