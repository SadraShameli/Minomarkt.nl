import type { Context, DAL } from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';

import { databaseLockedTransaction } from '../../lib/locked-transaction.ts';
import type { SmallLock } from '../../lib/locks.ts';
import { FormRequest } from './models/form-request';
import { FormRequestEvent } from './models/form-request-event';

export class RequestsService extends MedusaService({
    FormRequest,
    FormRequestEvent,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    underLock<Result>(
        lock: ReturnType<
            typeof SmallLock.request | typeof SmallLock.requestSender
        >,
        work: (context: Context) => Promise<Result>,
    ): Promise<Result> {
        return databaseLockedTransaction(lock, this.baseRepository_, work);
    }
}
