import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PaymentOutcome } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { readRefundedInFull } from '~/modules/payments/refunded-in-full';
import type { PaymentsService } from '~/modules/payments/service';

import { ORDERS_MODULE } from './index';
import type { OrdersService } from './service';

const OrdersFound = z.array(z.object({ id: z.string() }));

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
    return OrdersFound.parse(data).map(({ id }) => id);
}

export async function findPaidBefore(
    scope: MedusaContainer,
    { customerId, emailKey, exceptOrderId, phoneKey }: EarlierPerson,
): Promise<EarlierOrder[]> {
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
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ $or: people }, { order: { placed_at: 'ASC' } });
    const earlier = records.filter(
        (record) => record.order_id !== exceptOrderId,
    );
    if (earlier.length === 0) {
        return [];
    }
    const orderIds = earlier.map((record) => record.order_id);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [online, cash, refunded] = await Promise.all([
        payments.listMolliePayments({
            order_id: orderIds,
            outcome: PaymentOutcome.Booked,
        }),
        payments.listCashPayments({
            order_id: orderIds,
            taken_back_at: null,
        }),
        readRefundedInFull(payments, orderIds),
    ]);
    const paid = new Set([...online, ...cash].map((row) => row.order_id));
    return earlier
        .filter(
            ({ order_id: orderId }) =>
                paid.has(orderId) && !refunded.has(orderId),
        )
        .map((record) => ({
            orderId: record.order_id,
            number: String(record.visible_number),
        }));
}

export async function paidBefore(
    scope: MedusaContainer,
    person: EarlierPerson,
): Promise<boolean> {
    return (await findPaidBefore(scope, person)).length > 0;
}
