import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';

interface Transactions {
    transaction<Result>(
        work: (manager: SqlEntityManager) => Promise<Result>,
    ): Promise<Result>;
}

export function inTransaction<Result>(
    repository: Transactions,
    work: (manager: SqlEntityManager) => Promise<Result>,
): Promise<Result> {
    return repository.transaction(work);
}
