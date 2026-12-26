import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    LatePayment,
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type { MailOrSmsKind } from '../define.ts';
import type { Samples } from './index.ts';
import {
    amountsOf,
    DISCOUNT_LINES,
    inventOrder,
    inventReceipt,
    PART_REFUND,
    PART_REFUNDED_LINES,
    PICKUP,
    PLACED_AT,
    REFUNDED_LINES,
} from './orders.ts';

const order = inventOrder();
const ready = inventOrder({ state: OrderState.Ready });
const cash = inventOrder({
    method: null,
    openCents: order.amounts.total.netCents,
    paidAt: null,
    paidCents: 0,
    payState: PayState.ToPay,
    way: WayToPay.Cash,
});
const discounted = inventOrder({
    amounts: amountsOf(DISCOUNT_LINES, 120, 30),
    collector: { name: 'Sem Voorbeeld', phone: '+31200001043' },
    lines: DISCOUNT_LINES,
    note: 'Graag zonder ui.',
    points: { spent: 120, expected: 30, earned: 0, givenBack: 0, takenOff: 0 },
});
const unpaid = inventOrder({
    openCents: order.amounts.total.netCents,
    paidAt: null,
    paidCents: 0,
    payState: PayState.ToPay,
    state: OrderState.WaitingForPayment,
});
const expired = { ...unpaid, state: OrderState.PaymentExpired };
const cancelled = inventOrder({ state: OrderState.Cancelled });
const pickedUp = inventOrder({
    points: { spent: 0, expected: 0, earned: 28, givenBack: 0, takenOff: 0 },
    state: OrderState.PickedUp,
});
const refunded = inventOrder({
    lines: REFUNDED_LINES,
    payState: PayState.Refunded,
    state: OrderState.Cancelled,
});
const partRefunded = inventOrder({
    lines: PART_REFUNDED_LINES,
    payState: PayState.PartRefunded,
    state: OrderState.PickedUp,
});

const payAddress = '/afrekenen/order-pay/1042/?key=voorbeeld';
const receiptAddress = '/afrekenen/order-received/1042/bon/?key=voorbeeld';
const text = { name: 'Noor', number: '1042' };

export const orderSamples: Samples<MailOrSmsKind> = {
    [MessageKind.OrderConfirmed]: [
        { name: 'Online betaald', values: { order } },
        { name: 'Contant', values: { order: cash } },
        {
            name: 'Met pakket, korting en punten',
            values: { order: discounted },
        },
        {
            name: 'Betaald na het afhaalmoment',
            values: { order: { ...order, late: LatePayment.Over } },
        },
        {
            name: 'Zonder afhaalmoment',
            values: { order: { ...order, pickup: null } },
        },
    ],
    [MessageKind.OrderReceivedShort]: [{ name: 'Gewoon', values: { order } }],
    [MessageKind.OrderReady]: [
        { name: 'Gewoon', values: { order: ready } },
        {
            name: 'Zonder voornaam',
            values: {
                order: {
                    ...ready,
                    contact: { ...ready.contact, firstName: '' },
                },
            },
        },
    ],
    [MessageKind.OrderCancelled]: [
        { name: 'Gewoon', values: { order: cancelled } },
    ],
    [MessageKind.OrderCancelledShort]: [
        { name: 'Gewoon', values: { order: cancelled } },
    ],
    [MessageKind.OrderFinished]: [
        { name: 'Gewoon', values: { order: pickedUp } },
    ],
    [MessageKind.OrderUnpaid]: [
        {
            name: 'Moment nog vrij',
            values: { order: expired, payAddress },
        },
        {
            name: 'Moment niet meer vrij',
            values: { order: expired, payAddress: null },
        },
    ],
    [MessageKind.OrderOnHold]: [{ name: 'Gewoon', values: { order: unpaid } }],
    [MessageKind.PaymentFailed]: [
        { name: 'Gewoon', values: { order: unpaid, payAddress } },
    ],
    [MessageKind.PaymentLink]: [
        {
            name: 'Nieuwe bestelling',
            values: { changed: false, order: unpaid, payAddress },
        },
        {
            name: 'Na een wijziging',
            values: {
                changed: true,
                order: { ...order, openCents: 350 },
                payAddress,
            },
        },
    ],
    [MessageKind.PaymentReturned]: [
        {
            name: 'Gewoon',
            values: { amountCents: 2830, firstName: 'Noor', number: '1042' },
        },
    ],
    [MessageKind.OrderDetails]: [{ name: 'Gewoon', values: { order } }],
    [MessageKind.OrderReminder]: [{ name: 'Gewoon', values: { order } }],
    [MessageKind.OrderRefunded]: [
        { name: 'Gewoon', values: { order: refunded } },
    ],
    [MessageKind.OrderPartRefunded]: [
        {
            name: 'Een gerecht',
            values: {
                amountCents: 1150,
                changed: false,
                order: partRefunded,
            },
        },
        {
            name: 'Na een wijziging',
            values: {
                amountCents: 350,
                changed: true,
                order,
            },
        },
    ],
    [MessageKind.OrderNote]: [
        {
            name: 'Gewoon',
            values: { note: 'We maken je pizza zonder ui.', order },
        },
    ],
    [MessageKind.Receipt]: [
        {
            name: 'Gewoon',
            values: {
                order: pickedUp,
                receipt: inventReceipt(pickedUp.amounts),
                receiptAddress,
            },
        },
        {
            name: 'Twee btw-tarieven',
            values: {
                order: { ...discounted, state: OrderState.PickedUp },
                receipt: inventReceipt(discounted.amounts),
                receiptAddress,
            },
        },
    ],
    [MessageKind.ReceiptRefunded]: [
        {
            name: 'Gewoon',
            values: {
                order: refunded,
                receipt: inventReceipt(
                    refunded.amounts,
                    DocumentKind.RefundReceipt,
                ),
                receiptAddress,
            },
        },
    ],
    [MessageKind.ReceiptPartRefunded]: [
        {
            name: 'Gewoon',
            values: {
                order: partRefunded,
                receipt: inventReceipt(
                    PART_REFUND,
                    DocumentKind.RefundReceipt,
                ),
                receiptAddress,
            },
        },
    ],
    [MessageKind.WithdrawalReceived]: [
        {
            name: 'Gewoon',
            values: {
                askedAt: '2027-01-10T09:00:00.000Z',
                firstName: 'Noor',
                number: '1042',
                placedAt: PLACED_AT,
            },
        },
    ],
    [MessageKind.OrderReadySms]: [{ name: 'Gewoon', values: text }],
    [MessageKind.OrderConfirmedSms]: [
        {
            name: 'Gewoon',
            values: {
                ...text,
                address: order.address,
                late: null,
                pickup: PICKUP,
            },
        },
        {
            name: 'Betaald na het afhaalmoment',
            values: {
                ...text,
                address: order.address,
                late: LatePayment.Over,
                pickup: PICKUP,
            },
        },
    ],
    [MessageKind.OrderCancelledSms]: [
        { name: 'Geannuleerd', values: { ...text, unpaid: false } },
        { name: 'Niet betaald', values: { ...text, unpaid: true } },
    ],
    [MessageKind.OrderDelayedSms]: [
        { name: 'Gewoon', values: { ...text, start: '18:15' } },
    ],
    [MessageKind.OrderNoteSms]: [
        {
            name: 'Gewoon',
            values: { note: 'We maken je pizza zonder ui.', number: '1042' },
        },
    ],
};
