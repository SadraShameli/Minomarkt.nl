import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import type { StoppedWork } from '../payments/stopped-work.ts';
import { readStoppedStep, STATES_TO_FINISH } from './finish-step.ts';
import { finishStoppedWork } from './whole-order.ts';

const DAYS_TO_LOOK_BACK = 3;

async function find(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                state: [...STATES_TO_FINISH],
                updated_at: {
                    $gte: subDays(new Date(), DAYS_TO_LOOK_BACK),
                    $lte: settled,
                },
            },
            { select: ['id', 'order_id'] },
        );
    const stopped = await Promise.all(
        records.map((record) => readStoppedStep(scope, record.order_id)),
    );
    return stopped.flatMap((found) => (found === null ? [] : [found.orderId]));
}

async function finish(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readStoppedStep(scope, orderId)) !== null) {
        await finishStoppedWork(scope).run({ input: { orderId } });
    }
}

export const stoppedStep: StoppedWork = { find, finish };
