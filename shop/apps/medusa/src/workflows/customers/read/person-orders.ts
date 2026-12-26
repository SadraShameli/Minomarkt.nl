import type { MedusaContainer } from '@medusajs/framework/types';
import type { Cents, Moment } from '@minomarkt/shared/shapes/basics';
import type {
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import {
    moneyForStaff,
    readMoneyRows,
} from '../../staff-orders/read/order-money.ts';
import { readOrderIdsOfPerson } from './person-rows.ts';

export const PERSON_ORDERS_PER_PAGE = 20;

export interface PersonOrder {
    readonly id: string;
    readonly number: string;
    readonly payState: PayState;
    readonly placedAt: Moment;
    readonly state: OrderState;
    readonly totalCents: Cents;
    readonly way: WayToPay;
}

export interface PersonOrders {
    readonly orders: readonly PersonOrder[];
    readonly total: number;
}

export async function readPersonOrders(
    scope: MedusaContainer,
    personId: string,
    page = 1,
): Promise<PersonOrders> {
    const { ids, total } = await readOrderIdsOfPerson(scope, personId, {
        skip: (page - 1) * PERSON_ORDERS_PER_PAGE,
        take: PERSON_ORDERS_PER_PAGE,
    });
    if (ids.length === 0) {
        return { orders: [], total };
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: [...ids] },
            { order: { placed_at: 'DESC', order_id: 'DESC' } },
        );
    const money = await readMoneyRows(scope, records);
    return {
        orders: records.map((record) => {
            const rows = money.get(record.order_id);
            if (!rows) {
                throw new Error(
                    `The money of order ${record.order_id} was not read.`,
                );
            }
            return {
                id: record.order_id,
                number: String(record.visible_number),
                payState: moneyForStaff(record.state, rows).payState,
                placedAt: record.placed_at.toISOString(),
                state: record.state,
                totalCents: rows.lines.reduce(
                    (sum, { net_cents: cents }) => sum + cents,
                    0,
                ),
                way: record.way_to_pay,
            };
        }),
        total,
    };
}
