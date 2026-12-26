\connect monitor

CREATE SCHEMA monitor;
GRANT USAGE ON SCHEMA monitor TO monitor;

CREATE FUNCTION monitor.pgbackrest_info() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    data jsonb;
BEGIN
    CREATE TEMP TABLE temp_pgbackrest_data (data text);
    COPY temp_pgbackrest_data (data)
        FROM PROGRAM 'pgbackrest --output=json --log-level-console=off info' (FORMAT text);
    SELECT replace(temp_pgbackrest_data.data, E'\n', '\n')::jsonb
        INTO data
        FROM temp_pgbackrest_data;
    DROP TABLE temp_pgbackrest_data;
    RETURN data;
END $$;

CREATE FUNCTION monitor.restic_snapshots() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
    data jsonb;
BEGIN
    CREATE TEMP TABLE temp_restic_data (data text);
    COPY temp_restic_data (data)
        FROM PROGRAM 'restic snapshots --json --latest 1 --no-lock --no-cache' (FORMAT text);
    SELECT temp_restic_data.data::jsonb
        INTO data
        FROM temp_restic_data;
    DROP TABLE temp_restic_data;
    RETURN data;
END $$;

CREATE FUNCTION monitor.memory_share() RETURNS numeric
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
    SELECT (used - coalesce(can_go_away, 0)) / nullif(most, 'max')::numeric
    FROM (
        SELECT
            trim(E'\n' FROM pg_read_file('/sys/fs/cgroup/memory.current'))::numeric AS used,
            trim(E'\n' FROM pg_read_file('/sys/fs/cgroup/memory.max')) AS most,
            substring(pg_read_file('/sys/fs/cgroup/memory.stat') FROM 'inactive_file ([0-9]+)')::numeric AS can_go_away
    ) AS memory;
$$;

REVOKE ALL ON FUNCTION monitor.memory_share() FROM PUBLIC;
REVOKE ALL ON FUNCTION monitor.pgbackrest_info() FROM PUBLIC;
REVOKE ALL ON FUNCTION monitor.restic_snapshots() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION monitor.memory_share() TO monitor;
GRANT EXECUTE ON FUNCTION monitor.pgbackrest_info() TO monitor;
GRANT EXECUTE ON FUNCTION monitor.restic_snapshots() TO monitor;

CREATE TABLE monitor.restore_test (
    started_at timestamptz PRIMARY KEY,
    seconds integer NOT NULL,
    good boolean NOT NULL,
    differences text[] NOT NULL
);
GRANT SELECT ON monitor.restore_test TO monitor;
