import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { OrderState } from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { findOrderOfCart } from '../hooks/complete-cart.ts';
import { orderAddresses } from '../orders/order-addresses.ts';

const UNPAID: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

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
    if (!UNPAID.includes(record.state)) {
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
