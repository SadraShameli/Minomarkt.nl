import type { LoaderOptions } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { hasFigures, watchPool } from '@minomarkt/observability/figures';
import { z } from 'zod';

interface Pool {
    numFree(): number;
    numPendingAcquires(): number;
    numUsed(): number;
}

const Client = z.object({
    pool: z.custom<Pool>(
        (pool) =>
            typeof pool === 'object' &&
            pool !== null &&
            'numFree' in pool &&
            'numPendingAcquires' in pool &&
            'numUsed' in pool,
    ),
});

export default async function watchConnections({
    container,
}: LoaderOptions): Promise<void> {
    if (!hasFigures()) {
        return;
    }
    const { pool } = Client.parse(
        container.resolve(ContainerRegistrationKeys.PG_CONNECTION).client,
    );
    watchPool(() => ({
        free: pool.numFree(),
        used: pool.numUsed(),
        waiting: pool.numPendingAcquires(),
    }));
}
