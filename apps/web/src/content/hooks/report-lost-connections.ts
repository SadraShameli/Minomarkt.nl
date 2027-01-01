import { forNobody } from '@minomarkt/observability/caller';
import { watchPool } from '@minomarkt/observability/figures';
import { captureError } from '@minomarkt/observability/logger';
import type { PostgresAdapter } from '@payloadcms/db-postgres';
import type { DatabaseAdapterObj, Payload } from 'payload';

export function reportLostConnections({ db }: Pick<Payload, 'db'>): void {
    db.pool.on('error', (error) => {
        forNobody(() => captureError(error, { tag: 'content-database' }));
    });
}

export function watchConnections(payload: Pick<Payload, 'db'>): void {
    const { pool } = payload.db;
    reportLostConnections(payload);
    watchPool(() => ({
        free: pool.idleCount,
        used: pool.totalCount - pool.idleCount,
        waiting: pool.waitingCount,
    }));
}

export function dropEmptyRefusal(
    adapter: DatabaseAdapterObj<PostgresAdapter>,
): DatabaseAdapterObj<PostgresAdapter> {
    return {
        ...adapter,
        init: (start) => {
            const database = adapter.init(start);
            database.initializing.catch(() => null);
            return database;
        },
    };
}
