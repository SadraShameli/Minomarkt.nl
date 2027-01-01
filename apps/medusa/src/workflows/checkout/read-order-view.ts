import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';
import type { Locale } from '@minomarkt/shared/values/locale';

import { throwProblem } from '~/lib/problem';
import { isSameSecret } from '~/lib/same-secret';
import { contactLanguage } from '~/modules/orders/contact-language';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';
import { readMessagesWays } from '~/workflows/messages/messages-way';
import { readCustomerOf } from '~/workflows/orders/read-order-points';
import { ordersAsCustomerRead } from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrders } from '~/workflows/orders/read/customer-order';

const VISIBLE_NUMBER = /^[1-9]\d{0,8}$/;

export interface AskedOrder {
    readonly customerId: string | null;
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
    customerId: string | null,
    { order_id }: OrderRow,
): Promise<boolean> {
    return (
        customerId !== null &&
        customerId === (await readCustomerOf(scope, order_id))
    );
}

export async function findAskedOrder(
    scope: MedusaContainer,
    { customerId, key, number }: AskedOrder,
) {
    const record = await findRecord(scope, number);
    const hasKey = isSameSecret(key ?? undefined, record?.access_key ?? null);
    const maySee =
        record !== null &&
        (hasKey || (await isOwner(scope, customerId, record)));
    if (!maySee) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    return {
        orderId: record.order_id,
        rememberLanguage: async (language: Locale): Promise<void> => {
            if (language === contactLanguage(record)) {
                return;
            }
            const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
            await orders.updateOrderRecords({
                id: record.id,
                contact_language: language,
            });
        },
    };
}

async function possibleInLanguage(
    scope: MedusaContainer,
    language: Locale,
    possible: OrderView['possible'],
) {
    return Object.fromEntries(
        await Promise.all(
            Object.entries(possible).map(
                async ([action, answer]) =>
                    [
                        action,
                        answer.possible
                            ? answer
                            : {
                                  ...answer,
                                  reason: await problemInLanguage(
                                      scope,
                                      language,
                                      answer.reason,
                                  ),
                              },
                    ] as const,
            ),
        ),
    );
}

export async function viewsOfOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
    language: Locale,
): Promise<OrderView[]> {
    const dutch = await readCustomerOrders(scope, orderIds, language);
    const [orders, messagesBy] = await Promise.all([
        ordersAsCustomerRead(
            scope,
            dutch.map((order, place) => ({
                order,
                orderId: orderIds[place] ?? '',
            })),
            language,
        ),
        readMessagesWays(
            scope,
            dutch.map(({ contact }) => contact),
        ),
    ]);
    return Promise.all(
        orders.map(async (order, place) =>
            OrderView.parse({
                ...order,
                messagesBy: messagesBy[place],
                possible: await possibleInLanguage(
                    scope,
                    language,
                    order.possible,
                ),
            }),
        ),
    );
}

export async function viewOfOrder(
    scope: MedusaContainer,
    orderId: string,
    language: Locale,
): Promise<OrderView> {
    const [view] = await viewsOfOrders(scope, [orderId], language);
    if (view === undefined) {
        throw new Error(`Order ${orderId} was not read.`);
    }
    return view;
}

export async function readOrderView(
    scope: MedusaContainer,
    asked: AskedOrder,
    language: Locale,
): Promise<OrderView> {
    const { orderId } = await findAskedOrder(scope, asked);
    return viewOfOrder(scope, orderId, language);
}
