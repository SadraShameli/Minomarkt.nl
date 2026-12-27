import { forNobody } from '@minomarkt/observability/caller';
import { captureError } from '@minomarkt/observability/logger';
import type { Payload } from 'payload';

export function reportLostConnections({ db }: Pick<Payload, 'db'>): void {
    db.pool.on('error', (error) => {
        forNobody(() => captureError(error, { tag: 'content-database' }));
    });
}
