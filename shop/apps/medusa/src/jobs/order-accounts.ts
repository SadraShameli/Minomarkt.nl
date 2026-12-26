import type { MedusaContainer } from '@medusajs/framework/types';
import { addMinutes } from '@minomarkt/shared/dates';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import {
    ENDED_BY_CANCEL,
    makeAccountFromOrder,
    OrderAccount,
} from '../workflows/account/make-account-from-order.ts';

const MINUTES_FOR_THE_EVENT = 10;

export async function makeMissingAccounts(
    scope: MedusaContainer,
): Promise<JobResult> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                received_at: {
                    $lt: addMinutes(new Date(), -MINUTES_FOR_THE_EVENT),
                },
                state: { $nin: [...ENDED_BY_CANCEL] },
                wants_account: true,
            },
            { order: { received_at: 'ASC' }, select: ['id', 'order_id'] },
        );
    const faults: unknown[] = [];
    let made = 0;
    for (const { order_id } of records) {
        try {
            const answer = await makeAccountFromOrder(scope, order_id);
            made += answer === OrderAccount.Made ? 1 : 0;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some orders got no account.');
    }
    return { made };
}

const job = defineJob({
    name: 'order-accounts',
    times: '0 * * * *',
    work: makeMissingAccounts,
});

export default job;

export const config = job.config;
