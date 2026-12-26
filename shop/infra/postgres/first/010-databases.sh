#!/usr/bin/env bash
set -Eeuo pipefail

run() {
    psql --no-psqlrc --set=ON_ERROR_STOP=1 --username=postgres --dbname=postgres "$@"
}

run --file=/usr/local/share/shop/databases.sql

run <<'SQL'
\getenv monitor_password MONITOR_DATABASE_PASSWORD

CREATE ROLE monitor LOGIN PASSWORD :'monitor_password' IN ROLE pg_monitor;

CREATE DATABASE monitor;

REVOKE ALL ON DATABASE monitor FROM PUBLIC;
GRANT CONNECT ON DATABASE monitor TO monitor;
SQL
