import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';

import { readProblem } from '../../lib/problem.ts';
import type { OrderRow } from '../../modules/orders/history.ts';
import { readCustomerOf } from '../orders/read-order-points.ts';
import { findRecord } from '../staff-orders/read/find-record.ts';

export interface OwnOrder {
    readonly id: string;
    readonly number: string;
}

export async function findKnown(
    scope: MedusaContainer,
    idOrNumber: string,
): Promise<OrderRow | null> {
    try {
        return await findRecord(scope, idOrNumber);
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.NotFound) {
            return null;
        }
        throw error;
    }
}

export async function findOwnOrder(
    scope: MedusaContainer,
    customerId: string,
    idOrNumber: string,
): Promise<OwnOrder | null> {
    const record = await findKnown(scope, idOrNumber.replace(/^#/, ''));
    return record &&
        (await readCustomerOf(scope, record.order_id)) === customerId
        ? { id: record.order_id, number: String(record.visible_number) }
        : null;
}
