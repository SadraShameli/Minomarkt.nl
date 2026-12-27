import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    DocumentKind,
    LatePayment,
    OrderState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type { MailOrSmsKind } from '../define.ts';
import {
    amountsOf,
    CHANGED_LINES,
    DIFFERENCE,
    DISCOUNT_LINES,
    inventOrder,
    inventReceipt,
    PART_REFUND,
    PART_REFUNDED_LINES,
    PICKUP,
    REFUNDED_LINES,
} from './orders.ts';
import { named, type Samples, usual } from './sample.ts';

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
const changed = inventOrder({
    lines: CHANGED_LINES,
    paidCents: 2000,
    payState: PayState.PartRefunded,
});

const payAddress = '/afrekenen/betalen/1042/?code=voorbeeld';
const receiptAddress =
    '/afrekenen/bestelling-ontvangen/1042/bon/?code=voorbeeld';
const text = { name: 'Noor', number: '1042' };

export const orderSamples: Samples<MailOrSmsKind> = {
    [MessageKind.OrderConfirmed]: [
        named('Online betaald', { order }),
        named('Contant', { order: cash }),
        named('Met pakket, korting en punten', { order: discounted }),
        named('Betaald na het afhaalmoment', {
            order: { ...order, late: LatePayment.Over },
        }),
        named('Zonder afhaalmoment', { order: { ...order, pickup: null } }),
    ],
    [MessageKind.OrderReceivedShort]: usual({ order }),
    [MessageKind.OrderReady]: [
        named('Gewoon', { order: ready }),
        named('Zonder voornaam', {
            order: { ...ready, contact: { ...ready.contact, firstName: '' } },
        }),
    ],
    [MessageKind.OrderCancelled]: usual({ order: cancelled }),
    [MessageKind.OrderCancelledShort]: usual({ order: cancelled }),
    [MessageKind.OrderFinished]: usual({ order: pickedUp }),
    [MessageKind.OrderUnpaid]: [
        named('Moment nog vrij', { order: expired, payAddress }),
        named('Moment niet meer vrij', { order: expired, payAddress: null }),
    ],
    [MessageKind.OrderOnHold]: usual({ order: unpaid }),
    [MessageKind.PaymentFailed]: usual({ order: unpaid, payAddress }),
    [MessageKind.PaymentLink]: [
        named('Nieuwe bestelling', {
            changed: false,
            order: unpaid,
            payAddress,
        }),
        named('Na een wijziging', {
            changed: true,
            order: { ...order, openCents: 350 },
            payAddress,
        }),
    ],
    [MessageKind.PaymentReturned]: usual({
        amountCents: 2830,
        firstName: 'Noor',
        number: '1042',
    }),
    [MessageKind.OrderDetails]: usual({ order }),
    [MessageKind.OrderReminder]: usual({ order }),
    [MessageKind.OrderRefunded]: usual({
        amountCents: 2300,
        order: refunded,
    }),
    [MessageKind.OrderPartRefunded]: [
        named('Een gerecht', {
            amountCents: 1150,
            changed: false,
            order: partRefunded,
        }),
        named('Na een wijziging', {
            amountCents: 750,
            changed: true,
            order: changed,
            refundedEarlierCents: 500,
        }),
    ],
    [MessageKind.OrderNote]: usual({
        note: 'We maken je pizza zonder ui.',
        order,
    }),
    [MessageKind.Receipt]: [
        named('Gewoon', {
            order: pickedUp,
            receipt: inventReceipt(pickedUp.amounts),
            receiptAddress,
        }),
        named('Twee btw-tarieven', {
            order: { ...discounted, state: OrderState.PickedUp },
            receipt: inventReceipt(discounted.amounts),
            receiptAddress,
        }),
    ],
    [MessageKind.ReceiptRefunded]: usual({
        order: refunded,
        receipt: inventReceipt(refunded.amounts, DocumentKind.RefundReceipt),
        receiptAddress,
    }),
    [MessageKind.ReceiptPartRefunded]: [
        named('Een gerecht', {
            order: partRefunded,
            receipt: inventReceipt(PART_REFUND, DocumentKind.RefundReceipt),
            receiptAddress,
        }),
        named('Na een wijziging', {
            changed: true,
            order: changed,
            receipt: inventReceipt(DIFFERENCE, DocumentKind.RefundReceipt),
            receiptAddress,
            refundedEarlierCents: 500,
        }),
    ],
    [MessageKind.OrderReadySms]: usual(text),
    [MessageKind.OrderConfirmedSms]: [
        named('Gewoon', {
            ...text,
            address: order.address,
            late: null,
            pickup: PICKUP,
        }),
        named('Betaald na het afhaalmoment', {
            ...text,
            address: order.address,
            late: LatePayment.Over,
            pickup: PICKUP,
        }),
    ],
    [MessageKind.OrderCancelledSms]: [
        named('Geannuleerd', { ...text, unpaid: false }),
        named('Niet betaald', { ...text, unpaid: true }),
    ],
    [MessageKind.OrderDelayedSms]: usual({ ...text, start: '18:15' }),
    [MessageKind.OrderNoteSms]: usual({
        note: 'We maken je pizza zonder ui.',
        number: '1042',
    }),
};
