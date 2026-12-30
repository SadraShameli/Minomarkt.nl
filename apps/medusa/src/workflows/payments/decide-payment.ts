import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';

const CURRENCY = 'EUR';

export const PaymentDecision = {
    Nothing: 'nothing',
    Wait: 'wait',
    Failed: 'failed',
    Ended: 'ended',
    Receive: 'receive',
    Book: 'book',
    SellAgain: 'sell_again',
    BookForCancel: 'book_for_cancel',
    PayBack: 'pay_back',
    Show: 'show',
} as const;

export type PaymentDecision =
    (typeof PaymentDecision)[keyof typeof PaymentDecision];

export const BOOKED_DECISIONS: readonly PaymentDecision[] = [
    PaymentDecision.Receive,
    PaymentDecision.Book,
    PaymentDecision.SellAgain,
    PaymentDecision.BookForCancel,
];

export interface PaymentFacts {
    readonly outcome: PaymentOutcome;
    readonly wasReplaced: boolean;
    readonly attemptCents: number;
    readonly payment: {
        readonly status: PaymentState;
        readonly amountCents: number;
        readonly currency: string;
    };
    readonly orderState: OrderState;
    readonly hasSale: boolean;
    readonly openCents: number;
    readonly reversedCents: number;
}

function decideBooking(state: OrderState): PaymentDecision {
    switch (state) {
        case OrderState.WaitingForPayment:
        case OrderState.PaymentExpired: {
            return PaymentDecision.Receive;
        }
        case OrderState.CancelRequested: {
            return PaymentDecision.BookForCancel;
        }
        case OrderState.Received:
        case OrderState.Preparing:
        case OrderState.Ready:
        case OrderState.PickedUp:
        case OrderState.NotPickedUp:
        case OrderState.Cancelled: {
            return PaymentDecision.Book;
        }
    }
}

export function matchesPaymentAmount(
    payment: PaymentFacts['payment'],
    attemptCents: number,
): boolean {
    return (
        payment.currency === CURRENCY && payment.amountCents === attemptCents
    );
}

function decidePaid({
    attemptCents,
    openCents,
    orderState,
    payment,
    reversedCents,
    wasReplaced,
}: PaymentFacts): PaymentDecision {
    if (!matchesPaymentAmount(payment, attemptCents)) {
        return PaymentDecision.Show;
    }
    if (orderState === OrderState.Cancelled) {
        return PaymentDecision.PayBack;
    }
    if (
        orderState === OrderState.NotPickedUp &&
        reversedCents > 0 &&
        payment.amountCents === openCents + reversedCents
    ) {
        return PaymentDecision.SellAgain;
    }
    if (openCents > 0 && payment.amountCents === openCents) {
        return decideBooking(orderState);
    }
    return openCents <= 0 || wasReplaced
        ? PaymentDecision.PayBack
        : PaymentDecision.Show;
}

function decideUnfinished({
    hasSale,
    openCents,
    orderState,
    payment,
    reversedCents,
}: PaymentFacts): PaymentDecision {
    if (payment.status !== PaymentState.Paid) {
        return PaymentDecision.Nothing;
    }
    switch (orderState) {
        case OrderState.WaitingForPayment:
        case OrderState.PaymentExpired: {
            return PaymentDecision.Receive;
        }
        case OrderState.CancelRequested: {
            return hasSale
                ? PaymentDecision.Nothing
                : PaymentDecision.BookForCancel;
        }
        case OrderState.NotPickedUp: {
            return reversedCents > 0 && openCents + reversedCents === 0
                ? PaymentDecision.SellAgain
                : PaymentDecision.Nothing;
        }
        case OrderState.Received:
        case OrderState.Preparing:
        case OrderState.Ready:
        case OrderState.PickedUp:
        case OrderState.Cancelled: {
            return PaymentDecision.Nothing;
        }
    }
}

export function decidePayment(facts: PaymentFacts): PaymentDecision {
    if (facts.outcome === PaymentOutcome.Booked) {
        return decideUnfinished(facts);
    }
    if (facts.outcome !== PaymentOutcome.None) {
        return PaymentDecision.Nothing;
    }
    switch (facts.payment.status) {
        case PaymentState.Paid: {
            return decidePaid(facts);
        }
        case PaymentState.Pending: {
            return facts.orderState === OrderState.WaitingForPayment
                ? PaymentDecision.Wait
                : PaymentDecision.Nothing;
        }
        case PaymentState.Failed: {
            return PaymentDecision.Failed;
        }
        case PaymentState.Canceled:
        case PaymentState.Expired: {
            return PaymentDecision.Ended;
        }
        case PaymentState.Creating:
        case PaymentState.Open:
        case PaymentState.Replaced: {
            return PaymentDecision.Nothing;
        }
    }
}
