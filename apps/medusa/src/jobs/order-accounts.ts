import type { MedusaContainer } from '@medusajs/framework/types';
import { CANCELLED_STATES } from '@minomarkt/shared/values/order-steps';
import { subMinutes } from 'date-fns';

import { defineJob, type JobResult } from '../lib/jobs/run-job.ts';
import { ORDERS_MODULE } from '../modules/orders/index.ts';
import type { OrdersService } from '../modules/orders/service.ts';
import {
    giveAskedAccount,
} from '../workflows/account/make-account-from-order.ts';

const MINUTES_FOR_THE_EVENT = 10;

export async function makeForgottenAccounts(
    scope: MedusaContainer,
): Promise<JobResult> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                received_at: {
                    $lt: subMinutes(new Date(), MINUTES_FOR_THE_EVENT),
                },
                state: { $nin: [...CANCELLED_STATES] },
                wants_account: true,
            },
            { order: { received_at: 'ASC' }, select: ['id', 'order_id'] },
        );
    const faults: unknown[] = [];
    let made = 0;
    for (const { order_id } of records) {
        try {
            made += (await giveAskedAccount(scope, order_id)) ? 1 : 0;
        } catch (error) {
            faults.push(error);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Some asked accounts were not made.');
    }
    return { made };
}

const job = defineJob({
    name: 'order-accounts',
    times: '0 * * * *',
    work: makeForgottenAccounts,
});

export default job;

export const config = job.config;
