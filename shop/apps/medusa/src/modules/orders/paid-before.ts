import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PaymentOutcome } from '@minomarkt/shared/values/order';

import { PAYMENTS_MODULE } from '../payments/index.ts';
import type { PaymentsService } from '../payments/service.ts';
import { ORDERS_MODULE } from './index.ts';
import type { OrdersService } from './service.ts';

export interface EarlierPerson {
    readonly customerId: string | null;
    readonly emailKey: string | null;
    readonly phoneKey: string | null;
    readonly exceptOrderId: string | null;
}

export interface EarlierOrder {
    readonly orderId: string;
    readonly number: string;
}

async function readOrdersOfCustomer(
    scope: MedusaContainer,
    customerId: string,
): Promise<string[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customerId },
        });
    return data.map(({ id }) => id);
}

export async function findPaidBefore(
    scope: MedusaContainer,
    { customerId, emailKey, exceptOrderId, phoneKey }: EarlierPerson,
): Promise<EarlierOrder | null> {
    const ownOrders =
        customerId === null
            ? []
            : await readOrdersOfCustomer(scope, customerId);
    const people = [
        ...(emailKey ? [{ email_key: emailKey }] : []),
        ...(phoneKey ? [{ phone_key: phoneKey }] : []),
        ...(ownOrders.length > 0 ? [{ order_id: ownOrders }] : []),
    ];
    if (people.length === 0) {
        return null;
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ $or: people }, { order: { placed_at: 'DESC' } });
    const earlier = records.filter(
        (record) => record.order_id !== exceptOrderId,
    );
    if (earlier.length === 0) {
        return null;
    }
    const orderIds = earlier.map((record) => record.order_id);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [online, cash] = await Promise.all([
        payments.listMolliePayments({
            order_id: orderIds,
            outcome: PaymentOutcome.Booked,
        }),
        payments.listCashPayments({
            order_id: orderIds,
            taken_back_at: null,
        }),
    ]);
    const paid = new Set([...online, ...cash].map((row) => row.order_id));
    const found = earlier.find((record) => paid.has(record.order_id));
    return found
        ? { orderId: found.order_id, number: String(found.visible_number) }
        : null;
}

export async function paidBefore(
    scope: MedusaContainer,
    person: EarlierPerson,
): Promise<boolean> {
    return (await findPaidBefore(scope, person)) !== null;
}
