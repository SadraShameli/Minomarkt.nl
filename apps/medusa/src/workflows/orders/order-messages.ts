import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import type { CustomerOrder, ShopOrder } from '@minomarkt/emails/lib/values';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    type OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';

import { textOrNull } from '~/lib/text-or-null';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { MESSAGE_OFF, queueMessage } from '~/workflows/messages/queue-message';
import { readOrderToTell } from '~/workflows/staff-orders/read/read-order';

import { type OrderAddresses, orderAddresses } from './order-addresses';
import { asCustomerRead } from './read/as-customer-read';

export interface MessageOrder {
    readonly orderId: string;
    readonly customer: CustomerOrder;
    readonly shop: ShopOrder;
    readonly payAddress: string;
}

function customerOrderOf(
    order: OrderForStaff,
    { address, againAddress }: OrderAddresses,
): CustomerOrder {
    const paidMoments = [
        ...order.payments
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .flatMap(({ paidAt }) => (paidAt === null ? [] : [paidAt])),
        ...order.cash
            .filter(({ takenBackAt }) => takenBackAt === null)
            .map(({ receivedAt }) => receivedAt),
    ].toSorted();
    return {
        number: order.number,
        state: order.state,
        payState: order.payState,
        way: order.way,
        method: order.method,
        lines: order.lines,
        removedDishes: order.removedDishes,
        amounts: order.amounts,
        pickup: order.pickup,
        contact: order.contact,
        placedAt: order.placedAt,
        late: order.late,
        paidCents: order.paidCents,
        openCents: order.openCents,
        owedCents: order.owedCents,
        points: order.points,
        collector: order.collector,
        note: order.notes
            .filter(({ fromCustomer }) => fromCustomer)
            .map(({ text }) => text)
            .join('\n'),
        paidAt: paidMoments.at(-1) ?? null,
        address,
        againAddress,
    };
}

export function smsValuesOf({ collector, contact, number }: CustomerOrder) {
    return { name: textOrNull(collector?.name) ?? contact.firstName, number };
}

export async function readMessageOrder(
    scope: MedusaContainer,
    orderId: string,
    state?: OrderState,
): Promise<MessageOrder> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [{ access_key: accessKey }, read] = await Promise.all([
        readRecord(orders, orderId),
        readOrderToTell(scope, orderId),
    ]);
    const order = { ...read, state: state ?? read.state };
    const addresses = orderAddresses(order.number, accessKey);
    return {
        orderId,
        customer: await asCustomerRead(
            scope,
            orderId,
            customerOrderOf(order, addresses),
            order.language,
        ),
        shop: order,
        payAddress: addresses.payAddress,
    };
}

export const readMessageOrderStep = createStep(
    'read-message-order',
    async (
        { orderId, state }: { orderId: string; state: OrderState },
        { container },
    ) => new StepResponse(await readMessageOrder(container, orderId, state)),
);

export interface UnpaidMessage {
    readonly attemptId: string | null;
    readonly isWanted: boolean;
    readonly mayPay: boolean;
}

export function unpaidKey(orderId: string, attemptId: string | null): string {
    return `order:${orderId}:${MessageKind.OrderUnpaid}:${attemptId ?? 'none'}`;
}

function smsOfCancel(order: CustomerOrder, unpaid: boolean) {
    return { ...smsValuesOf(order), unpaid };
}

export function queueConfirmation(order: WorkflowData<MessageOrder>): void {
    const mail = transform({ order }, ({ order: given }) => ({
        language: given.shop.language,
        subject: { type: SubjectType.Order, id: given.orderId },
        values: { order: given.customer },
        smsValues: {
            address: given.customer.address,
            late: given.customer.late,
            name: given.customer.contact.firstName,
            number: given.customer.number,
            pickup: given.customer.pickup,
        },
    }));
    const confirmed = queueMessage(
        transform({ mail }, ({ mail: { subject, ...content } }) => ({
            ...content,
            subject,
            key: `order:${subject.id}:${MessageKind.OrderConfirmed}`,
            kind: MessageKind.OrderConfirmed,
        })),
    ).config({ name: 'queue-order-confirmed' });
    when(
        'confirmation-is-off',
        { confirmed },
        (queued) => queued.confirmed === MESSAGE_OFF,
    ).then(() => {
        queueMessage(
            transform({ mail }, ({ mail: { subject, values, language } }) => ({
                language,
                subject,
                values,
                key: `order:${subject.id}:${MessageKind.OrderReceivedShort}`,
                kind: MessageKind.OrderReceivedShort,
            })),
        ).config({ name: 'queue-order-received-short' });
    });
}

export function queueCancelled(
    order: WorkflowData<MessageOrder>,
    isWanted: WorkflowData<boolean>,
): void {
    const cancelled = when(
        'cancel-of-received-order',
        { isWanted },
        (given) => given.isWanted,
    ).then(() =>
        queueMessage(
            transform({ order }, ({ order: { customer, orderId, shop } }) => ({
                language: shop.language,
                subject: { type: SubjectType.Order, id: orderId },
                values: { order: customer },
                smsValues: smsOfCancel(customer, false),
                key: `order:${orderId}:${MessageKind.OrderCancelled}`,
                kind: MessageKind.OrderCancelled,
            })),
        ).config({ name: 'queue-order-cancelled' }),
    );
    when(
        'cancel-message-is-off',
        { cancelled },
        (queued) => queued.cancelled === MESSAGE_OFF,
    ).then(() => {
        queueMessage(
            transform({ order }, ({ order: { customer, orderId, shop } }) => ({
                language: shop.language,
                subject: { type: SubjectType.Order, id: orderId },
                values: { order: customer },
                key: `order:${orderId}:${MessageKind.OrderCancelledShort}`,
                kind: MessageKind.OrderCancelledShort,
            })),
        ).config({ name: 'queue-order-cancelled-short' });
    });
}

export function queueUnpaid(
    order: WorkflowData<MessageOrder>,
    unpaid: WorkflowData<UnpaidMessage>,
): void {
    when(
        'cancel-of-unpaid-order',
        { unpaid },
        (given) => given.unpaid.isWanted,
    ).then(() => {
        queueMessage(
            transform({ order, unpaid }, (given) => {
                const { customer, orderId, payAddress } = given.order;
                const { attemptId, mayPay } = given.unpaid;
                return {
                    subject: { type: SubjectType.Order, id: orderId },
                    values: {
                        order: customer,
                        payAddress: mayPay ? payAddress : null,
                    },
                    smsValues: smsOfCancel(customer, true),
                    language: given.order.shop.language,
                    key: unpaidKey(orderId, attemptId),
                    kind: MessageKind.OrderUnpaid,
                };
            }),
        ).config({ name: 'queue-order-unpaid' });
    });
}
