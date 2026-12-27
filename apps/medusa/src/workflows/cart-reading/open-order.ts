import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { OrderState } from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { findOrderOfCart } from '../hooks/complete-cart.ts';
import { orderAddresses } from '../orders/order-addresses.ts';

const UNPAID: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
]);

const CANCELLED: ReadonlySet<OrderState> = new Set([
    OrderState.CancelRequested,
    OrderState.Cancelled,
]);

export function givesCartBack({
    received_at: receivedAt,
    state,
}: Pick<OrderRow, 'received_at' | 'state'>): boolean {
    return CANCELLED.has(state) && receivedAt === null;
}

export interface OpenOrder {
    readonly isHeld: boolean;
    readonly orderId: string;
    readonly shown: NonNullable<CartView['openOrder']>;
}

export async function readOpenOrder(
    scope: MedusaContainer,
    cartId: string,
): Promise<OpenOrder | null> {
    const orderId = await findOrderOfCart(scope, cartId);
    if (orderId === null) {
        return null;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    if (record === undefined) {
        return throwProblem(ProblemCode.Busy, {});
    }
    const { address } = orderAddresses(
        String(record.visible_number),
        record.access_key,
    );
    if (!UNPAID.has(record.state) && !givesCartBack(record)) {
        return throwProblem(ProblemCode.CartAlreadyOrdered, { address });
    }
    return {
        isHeld: record.state === OrderState.WaitingForPayment,
        orderId,
        shown: {
            address,
            heldUntil: record.hold_until?.toISOString() ?? null,
        },
    };
}
