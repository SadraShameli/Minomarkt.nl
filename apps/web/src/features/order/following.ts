import { OrderRow } from './order-state';

export interface Following {
    readonly mostQuestions: number | null;
    readonly pauseMs: number;
}

const WAITING_FOR_PAYMENT: Following = {
    mostQuestions: 24,
    pauseMs: 5000,
};

const WAITING_FOR_PICKUP: Following = {
    mostQuestions: null,
    pauseMs: 30_000,
};

export function followingOf(row: OrderRow): Following | null {
    if (row <= OrderRow.PaymentOpen) {
        return WAITING_FOR_PAYMENT;
    }
    return row >= OrderRow.ReceivedPaid && row <= OrderRow.Ready
        ? WAITING_FOR_PICKUP
        : null;
}
