import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';

import { throwProblem } from '../../lib/problem.ts';
import { isSameSecret } from '../../lib/same-secret.ts';
import type { OrderRow } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { requireCustomer } from '../../modules/people/access/require-customer.ts';
import { readCustomerOf } from '../orders/read-order-points.ts';
import { readCustomerOrder } from '../orders/read/customer-order.ts';

const VISIBLE_NUMBER = /^[1-9]\d{0,8}$/;

export interface AskedOrder {
    readonly auth: AuthContext | undefined;
    readonly key: string | null;
    readonly number: string;
}

async function findRecord(
    scope: MedusaContainer,
    number: string,
): Promise<OrderRow | null> {
    if (!VISIBLE_NUMBER.test(number)) {
        return null;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ visible_number: Number(number) }, { take: 1 });
    return record ?? null;
}

async function isOwner(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
    { order_id }: OrderRow,
): Promise<boolean> {
    if (!auth?.actor_id) {
        return false;
    }
    const [{ customerId }, ownerId] = await Promise.all([
        requireCustomer(scope, auth),
        readCustomerOf(scope, order_id),
    ]);
    return customerId === ownerId;
}

export async function findAskedOrder(
    scope: MedusaContainer,
    { auth, key, number }: AskedOrder,
): Promise<string> {
    const record = await findRecord(scope, number);
    const hasKey = isSameSecret(key ?? undefined, record?.access_key ?? null);
    const maySee =
        record !== null && (hasKey || (await isOwner(scope, auth, record)));
    return maySee
        ? record.order_id
        : throwProblem(ProblemCode.NotFound, {});
}

export async function viewOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderView> {
    return OrderView.parse(await readCustomerOrder(scope, orderId));
}

export async function readOrderView(
    scope: MedusaContainer,
    asked: AskedOrder,
): Promise<OrderView> {
    return viewOfOrder(scope, await findAskedOrder(scope, asked));
}
