import type { DAL, MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    databaseLockedTransaction,
    lockedTransaction,
} from '../../src/lib/locked-transaction.ts';
import { SmallLock } from '../../src/lib/locks.ts';

const lock = SmallLock.request('request_1');
const manager = { execute: vi.fn(async () => []) };
const repository = {
    transaction: (work: (given: unknown) => Promise<unknown>) => work(manager),
} as unknown as DAL.RepositoryService;
const redisLock = vi.fn(
    async (_key: string, work: () => Promise<unknown>) => work(),
);
const scope = {
    resolve: () => ({ execute: redisLock }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.clearAllMocks();
});

describe('a locked transaction', () => {
    it('waits for the lock in the database before it works', async () => {
        const work = vi.fn(async () => {
            expect(manager.execute).toHaveBeenCalledOnce();
            return 'done';
        });
        expect(await databaseLockedTransaction(lock, repository, work)).toBe(
            'done',
        );
        expect(manager.execute).toHaveBeenCalledWith(
            expect.stringContaining('pg_advisory_xact_lock'),
            [lock],
        );
        expect(work).toHaveBeenCalledWith({ transactionManager: manager });
        expect(redisLock).not.toHaveBeenCalled();
    });

    it('takes the lock of Redis around it when it is asked', async () => {
        await lockedTransaction(scope, lock, repository, async () => 'done');
        expect(redisLock).toHaveBeenCalledOnce();
        expect(manager.execute).toHaveBeenCalledOnce();
    });
});
