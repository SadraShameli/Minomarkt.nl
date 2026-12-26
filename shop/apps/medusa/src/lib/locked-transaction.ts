import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type {
    Context,
    DAL,
    MedusaContainer,
} from '@medusajs/framework/types';

import { type SmallLock, underSmallLock } from './locks.ts';

const WAIT_FOR_LOCK = 'select pg_advisory_xact_lock(hashtextextended(?, 0))';

export function databaseLockedTransaction<Result>(
    lock: SmallLock,
    repository: DAL.RepositoryService,
    work: (context: Context) => Promise<Result>,
): Promise<Result> {
    return repository.transaction<SqlEntityManager>(
        async (transactionManager) => {
            await transactionManager.execute(WAIT_FOR_LOCK, [lock]);
            return work({ transactionManager });
        },
    );
}

export function lockedTransaction<Result>(
    scope: MedusaContainer,
    lock: SmallLock,
    repository: DAL.RepositoryService,
    work: (context: Context) => Promise<Result>,
): Promise<Result> {
    return underSmallLock(scope, lock, () =>
        databaseLockedTransaction(lock, repository, work),
    );
}
