#!/usr/bin/env bash
set -Eeuo pipefail

[ -e "$COPIES_FOLDER/passwords-are-set" ]
exec pg_isready --quiet --host=127.0.0.1 --username=postgres
