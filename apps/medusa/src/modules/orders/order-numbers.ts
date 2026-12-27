import type { MedusaContainer } from '@medusajs/framework/types';

import { ORDERS_MODULE } from './index.ts';
import type { OrdersService } from './service.ts';

export async function readOrderNumbers(
    scope: MedusaContainer,
    orderIds: readonly (string | null)[],
): Promise<ReadonlyMap<string, string>> {
    const ids = [...new Set(orderIds.filter((id) => id !== null))];
    if (ids.length === 0) {
        return new Map();
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: ids },
            { select: ['id', 'order_id', 'visible_number'] },
        );
    return new Map(
        records.map(({ order_id, visible_number }) => [
            order_id,
            String(visible_number),
        ]),
    );
}
