import type { MedusaContainer } from '@medusajs/framework/types';
import { OrderState } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import type { StoppedWork } from '../payments/stopped-work.ts';
import { readStoppedStepBack } from './finish-step-back.ts';
import { finishStoppedWork } from './whole-order.ts';

async function find(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const preparing = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { state: OrderState.Preparing, updated_at: { $lte: settled } },
            { select: ['id', 'order_id'] },
        );
    const stopped = await Promise.all(
        preparing.map((record) => readStoppedStepBack(scope, record.order_id)),
    );
    return stopped.flatMap((found) => (found === null ? [] : [found.orderId]));
}

async function finish(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if ((await readStoppedStepBack(scope, orderId)) !== null) {
        await finishStoppedWork(scope).run({ input: { orderId } });
    }
}

export const stoppedStepBack: StoppedWork = { find, finish };
