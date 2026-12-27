#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
source infra/docker/remember.sh
SHOP_COMMIT=$(<version)
export SHOP_COMMIT
exec bun --preload ./apps/render/instrument.ts apps/render/src/server.ts
