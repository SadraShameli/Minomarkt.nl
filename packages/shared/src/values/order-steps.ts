import { OrderState, PayState, RefundState } from './order.ts';

type Steps = Readonly<Record<OrderState, readonly OrderState[]>>;

export const ORDER_STEPS: Steps = {
    [OrderState.WaitingForPayment]: [
        OrderState.Received,
        OrderState.PaymentExpired,
        OrderState.CancelRequested,
    ],
    [OrderState.PaymentExpired]: [
        OrderState.WaitingForPayment,
        OrderState.Received,
        OrderState.CancelRequested,
    ],
    [OrderState.Received]: [OrderState.Preparing, OrderState.CancelRequested],
    [OrderState.Preparing]: [OrderState.Ready, OrderState.CancelRequested],
    [OrderState.Ready]: [
        OrderState.PickedUp,
        OrderState.NotPickedUp,
        OrderState.CancelRequested,
    ],
    [OrderState.PickedUp]: [],
    [OrderState.NotPickedUp]: [OrderState.PickedUp, OrderState.CancelRequested],
    [OrderState.CancelRequested]: [OrderState.Cancelled],
    [OrderState.Cancelled]: [],
};

export const CORRECT_STEPS: Steps = {
    [OrderState.WaitingForPayment]: [],
    [OrderState.PaymentExpired]: [],
    [OrderState.Received]: [],
    [OrderState.Preparing]: [OrderState.Received],
    [OrderState.Ready]: [OrderState.Preparing],
    [OrderState.PickedUp]: [OrderState.Ready],
    [OrderState.NotPickedUp]: [],
    [OrderState.CancelRequested]: [],
    [OrderState.Cancelled]: [],
};

export const TO_BE_PICKED_UP: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

export const UNPAID_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

export const CANCELLED_STATES: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

export const OPEN_REFUNDS: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

export const REFUNDS_GONE_BACK: readonly RefundState[] = [
    RefundState.AtMollie,
    RefundState.Done,
];

export function countsAsOrder(state: OrderState, isRefunded: boolean): boolean {
    return (
        state !== OrderState.Cancelled &&
        state !== OrderState.CancelRequested &&
        !isRefunded
    );
}

export function payState(
    paidCents: number,
    refundedCents: number,
    chargedBackCents: number,
): PayState {
    if (chargedBackCents > 0) {
        return PayState.ChargedBack;
    }
    if (paidCents <= 0) {
        return PayState.ToPay;
    }
    if (refundedCents >= paidCents) {
        return PayState.Refunded;
    }
    return refundedCents > 0 ? PayState.PartRefunded : PayState.Paid;
}
