import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import type { StoppedWork } from '../payments/stopped-work.ts';
import { DAYS_TO_LOOK_BACK, findStoppedSteps } from './finish-step.ts';
import { finishStoppedWork } from './whole-order.ts';

async function find(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                updated_at: {
                    $gte: subDays(new Date(), DAYS_TO_LOOK_BACK),
                    $lte: settled,
                },
            },
            { select: ['id', 'order_id'], take: null },
        );
    const stopped = await findStoppedSteps(
        scope,
        records.map((record) => record.order_id),
    );
    return stopped.map(({ orderId }) => orderId);
}

async function finish(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await findStoppedSteps(scope, [orderId])).length > 0) {
        await finishStoppedWork(scope).run({ input: { orderId } });
    }
}

export const stoppedStep: StoppedWork = { find, finish };
