import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderView } from '@minomarkt/shared/shapes/order';

import { throwProblem } from '~/lib/problem';
import { isSameSecret } from '~/lib/same-secret';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';
import { languageOfOrder } from '~/workflows/messages/language-of';
import { readMessagesWay } from '~/workflows/messages/person-message';
import { readCustomerOf } from '~/workflows/orders/read-order-points';
import { asCustomerRead } from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';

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
): Promise<string> {
    const record = await findRecord(scope, number);
    const hasKey = isSameSecret(key ?? undefined, record?.access_key ?? null);
    const maySee =
        record !== null &&
        (hasKey || (await isOwner(scope, customerId, record)));
    return maySee ? record.order_id : throwProblem(ProblemCode.NotFound, {});
}

export async function viewOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderView> {
    const [language, dutch] = await Promise.all([
        languageOfOrder(scope, orderId),
        readCustomerOrder(scope, orderId),
    ]);
    const [order, messagesBy] = await Promise.all([
        asCustomerRead(scope, orderId, dutch),
        readMessagesWay(scope, dutch.contact),
    ]);
    const possible = await Promise.all(
        Object.entries(order.possible).map(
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
    );
    return OrderView.parse({
        ...order,
        messagesBy,
        possible: Object.fromEntries(possible),
    });
}

export async function readOrderView(
    scope: MedusaContainer,
    asked: AskedOrder,
): Promise<OrderView> {
    return viewOfOrder(scope, await findAskedOrder(scope, asked));
}
