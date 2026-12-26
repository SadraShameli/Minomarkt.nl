import type { MedusaContainer } from '@medusajs/framework/types';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';

export const OrderNumber = z
    .string()
    .trim()
    .transform((typed) => typed.replace(/^#/, ''))
    .pipe(z.string().regex(/^\d{1,9}$/));

export async function numbersOf(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: [...orderIds] },
            { select: ['order_id', 'visible_number'] },
        );
    return records.map((record) => `#${record.visible_number}`);
}
