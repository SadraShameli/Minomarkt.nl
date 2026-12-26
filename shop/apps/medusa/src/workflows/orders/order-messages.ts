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

import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { MESSAGE_OFF, queueMessage } from '../messages/queue-message.ts';
import { readOrder } from '../staff-orders/read/read-order.ts';

export interface OrderAddresses {
    readonly address: string;
    readonly payAddress: string;
    readonly againAddress: string;
}

export interface MessageOrder {
    readonly orderId: string;
    readonly customer: CustomerOrder;
    readonly shop: ShopOrder;
    readonly payAddress: string;
}

export function orderAddresses(
    number: string,
    accessKey: string,
): OrderAddresses {
    const key = new URLSearchParams({ key: accessKey });
    const again = new URLSearchParams({ order: number, key: accessKey });
    return {
        address: `/afrekenen/order-received/${number}/?${key}`,
        payAddress: `/afrekenen/order-pay/${number}/?${key}`,
        againAddress: `/account/opnieuw/?${again}`,
    };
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
        amounts: order.amounts,
        pickup: order.pickup,
        contact: order.contact,
        placedAt: order.placedAt,
        late: order.late,
        paidCents: order.paidCents,
        openCents: order.openCents,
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

export async function readMessageOrder(
    scope: MedusaContainer,
    orderId: string,
    state?: OrderState,
): Promise<MessageOrder> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const { access_key: accessKey } = await readRecord(orders, orderId);
    const read = await readOrder(scope, orderId);
    const order = { ...read, state: state ?? read.state };
    const addresses = orderAddresses(order.number, accessKey);
    return {
        orderId,
        customer: customerOrderOf(order, addresses),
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

export function queueConfirmation(order: WorkflowData<MessageOrder>): void {
    const mail = transform({ order }, ({ order: { customer, orderId } }) => ({
        subject: { type: SubjectType.Order, id: orderId },
        values: { order: customer },
        smsValues: {
            address: customer.address,
            late: customer.late,
            name: customer.contact.firstName,
            number: customer.number,
            pickup: customer.pickup,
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
            transform({ mail }, ({ mail: { subject, values } }) => ({
                subject,
                values,
                key: `order:${subject.id}:${MessageKind.OrderReceivedShort}`,
                kind: MessageKind.OrderReceivedShort,
            })),
        ).config({ name: 'queue-order-received-short' });
    });
}
