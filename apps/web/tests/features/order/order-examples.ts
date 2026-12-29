import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import {
    AmountPart,
    LatePayment,
    OrderState,
    PaymentState,
    PayMethod,
    PayState,
    RefundPurpose,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';

import { OrderRow } from '~/features/order/order-kinds';

export interface OrderExample {
    readonly name: string;
    readonly row: OrderRow;
    readonly view: OrderView;
}

type Attempt = NonNullable<OrderView['lastAttempt']>;
type Refund = OrderView['refunds'][number];

const TOTAL_CENTS = 2500;
const LOW_RATE = 900;
const WHOLE = 10_000;
const PIECES = 2;

const PLACED_AT = '2027-01-09T16:30:00.000Z';
export const HELD_UNTIL = '2027-01-09T16:45:00.000Z';
const LATER = '2027-01-09T18:15:00.000Z';
const PAY_ADDRESS = 'https://pay.example.test/checkout/example';

const YES = { possible: true } as const;

const NOTHING = {
    baseCents: 0,
    couponCents: 0,
    grossCents: 0,
    netCents: 0,
    packageCents: 0,
    pointsCents: 0,
    vatCents: 0,
};

function no(reason: ShopProblem) {
    return { possible: false, reason } as const;
}

const NOT_NOW = no({
    code: ProblemCode.NotPossibleNow,
    values: { at: null, person: null, state: null },
});

const NOTHING_POSSIBLE: OrderView['possible'] = {
    again: NOT_NOW,
    cancel: NOT_NOW,
    change: NOT_NOW,
    otherWay: NOT_NOW,
    pay: NOT_NOW,
};

const UNPAID_POSSIBLE: OrderView['possible'] = {
    ...NOTHING_POSSIBLE,
    cancel: YES,
    change: YES,
    otherWay: YES,
    pay: YES,
};

const PLACED_POSSIBLE: OrderView['possible'] = {
    ...NOTHING_POSSIBLE,
    again: YES,
};

function columnsOf(pointsCents: Cents) {
    const netCents = TOTAL_CENTS - pointsCents;
    const baseCents = Math.round((netCents * WHOLE) / (WHOLE + LOW_RATE));
    return {
        ...NOTHING,
        baseCents,
        grossCents: TOTAL_CENTS,
        netCents,
        pointsCents,
        vatCents: netCents - baseCents,
    };
}

function amountsOf(pointsCents: Cents): OrderView['amounts'] {
    const columns = columnsOf(pointsCents);
    const part = { part: AmountPart.Goods, vatRate: LOW_RATE, ...columns };
    return {
        coupons: [],
        depositCents: 0,
        goodsCents: TOTAL_CENTS,
        lines: [{ ...part, coupons: [], lineId: 'line_1', pieces: PIECES }],
        packages: [],
        pointsEarned: 0,
        pointsSpent: pointsCents,
        rates: [part],
        total: columns,
    };
}

function orderWith(
    changes: Partial<OrderView>,
    pointsCents: Cents = 0,
): OrderView {
    const amounts = amountsOf(pointsCents);
    return {
        account: false,
        amounts,
        chargeback: null,
        collector: null,
        contact: {
            email: 'sam@example.test',
            firstName: 'Sam',
            lastName: 'Voorbeeld',
            phone: '0612345678',
        },
        messagesBy: MessageChannel.Email,
        endedAt: null,
        heldUntil: null,
        lastAttempt: null,
        late: null,
        removedDishes: [],
        lines: [
            {
                address: 'kapsalon',
                allergens: [],
                amounts: amounts.lines,
                choices: [],
                dishId: 'prod_1',
                googleId: null,
                id: 'line_1',
                mailNote: '',
                name: 'Kapsalon',
                package: null,
                photo: null,
                pieceCents: TOTAL_CENTS / PIECES,
                unit: DishUnit.Piece,
                pieces: PIECES,
                productNumber: null,
                refunded: NOTHING,
                refundedPieces: 0,
            },
        ],
        method: PayMethod.Ideal,
        note: '',
        number: '1042',
        openCents: 0,
        owedCents: 0,
        paidCents: 0,
        payState: PayState.ToPay,
        pickedUpAt: null,
        pickup: { day: '2027-01-09', end: '18:45', start: '18:30' },
        pickupChanged: false,
        placedAt: PLACED_AT,
        points: null,
        possible: NOTHING_POSSIBLE,
        receipts: [],
        receivedAt: null,
        refunds: [],
        returnedCents: 0,
        returningCents: 0,
        state: OrderState.WaitingForPayment,
        way: WayToPay.Online,
        ...changes,
    };
}

function attempt(state: PaymentState): Attempt {
    return {
        method: PayMethod.Ideal,
        payAddress: state === PaymentState.Open ? PAY_ADDRESS : null,
        startedAt: PLACED_AT,
        state,
    };
}

function refund(state: RefundState, amountCents: Cents = TOTAL_CENTS): Refund {
    return {
        amountCents,
        at: LATER,
        id: `refund_${state}`,
        purpose: RefundPurpose.Order,
        state,
        way: RefundWay.Online,
    };
}

function waiting(state: PaymentState): OrderView {
    return orderWith({
        heldUntil: HELD_UNTIL,
        lastAttempt: attempt(state),
        openCents: TOTAL_CENTS,
        possible: UNPAID_POSSIBLE,
    });
}

function expired(
    reason: ShopProblem | null,
    state: PaymentState = PaymentState.Expired,
): OrderView {
    return orderWith({
        lastAttempt: attempt(state),
        openCents: TOTAL_CENTS,
        possible:
            reason === null
                ? UNPAID_POSSIBLE
                : { ...NOTHING_POSSIBLE, change: YES, pay: no(reason) },
        state: OrderState.PaymentExpired,
    });
}

function paid(state: OrderState, changes: Partial<OrderView> = {}): OrderView {
    return orderWith({
        lastAttempt: attempt(PaymentState.Paid),
        paidCents: TOTAL_CENTS,
        payState: PayState.Paid,
        possible: PLACED_POSSIBLE,
        receivedAt: PLACED_AT,
        state,
        ...changes,
    });
}

function toPayInShop(
    state: OrderState,
    changes: Partial<OrderView> = {},
): OrderView {
    return orderWith({
        method: null,
        openCents: TOTAL_CENTS,
        possible: { ...PLACED_POSSIBLE, pay: YES },
        receivedAt: PLACED_AT,
        state,
        way: WayToPay.Cash,
        ...changes,
    });
}

function cancelled(...refunds: Refund[]): OrderView {
    const isBack = refunds.every(({ state }) => state === RefundState.Done);
    return paid(OrderState.Cancelled, {
        endedAt: LATER,
        payState: isBack ? PayState.Refunded : PayState.Paid,
        refunds,
    });
}

const chosen = { day: '2027-01-09', end: '18:45', start: '18:30' };

export const ORDER_EXAMPLES: readonly OrderExample[] = [
    {
        name: 'Betaling wordt gemaakt',
        row: OrderRow.PaymentBeingMade,
        view: waiting(PaymentState.Creating),
    },
    {
        name: 'Bank controleert de betaling',
        row: OrderRow.PaymentOpen,
        view: waiting(PaymentState.Pending),
    },
    {
        name: 'Betaling staat open',
        row: OrderRow.PaymentOpen,
        view: waiting(PaymentState.Open),
    },
    {
        name: 'Betaling mislukt',
        row: OrderRow.PaymentFailed,
        view: waiting(PaymentState.Failed),
    },
    {
        name: 'Verlopen, moment nog vrij',
        row: OrderRow.ExpiredStillFree,
        view: expired(null),
    },
    {
        name: 'Verlopen, moment voorbij',
        row: OrderRow.ExpiredTimeOver,
        view: expired({ code: ProblemCode.TimeInvalid, values: {} }),
    },
    {
        name: 'Verlopen, moment vol',
        row: OrderRow.ExpiredTimeGone,
        view: expired({ code: ProblemCode.TimeFull, values: chosen }),
    },
    {
        name: 'Verlopen, punten weg',
        row: OrderRow.ExpiredPartsGone,
        view: expired({
            code: ProblemCode.PointsTooFew,
            values: { balance: 0 },
        }),
    },
    {
        name: 'Verlopen, bank controleert nog',
        row: OrderRow.ExpiredBankChecks,
        view: expired(
            { code: ProblemCode.TimeInvalid, values: {} },
            PaymentState.Pending,
        ),
    },
    {
        name: 'Ontvangen en betaald',
        row: OrderRow.ReceivedPaid,
        view: paid(OrderState.Received),
    },
    {
        name: 'Ontvangen, niets te betalen',
        row: OrderRow.ReceivedNothingToPay,
        view: orderWith(
            {
                account: true,
                possible: PLACED_POSSIBLE,
                receivedAt: PLACED_AT,
                state: OrderState.Received,
            },
            TOTAL_CENTS,
        ),
    },
    {
        name: 'Ontvangen, betalen in de winkel',
        row: OrderRow.ReceivedToPayInShop,
        view: toPayInShop(OrderState.Received),
    },
    {
        name: 'Betaald na het afhaalmoment',
        row: OrderRow.PaidAfterTime,
        view: paid(OrderState.Received, { late: LatePayment.Over }),
    },
    {
        name: 'Betaald toen het moment vol was',
        row: OrderRow.PaidWhenFull,
        view: paid(OrderState.Received, { late: LatePayment.Full }),
    },
    {
        name: 'In voorbereiding',
        row: OrderRow.Preparing,
        view: paid(OrderState.Preparing),
    },
    {
        name: 'Klaar voor afhalen',
        row: OrderRow.Ready,
        view: paid(OrderState.Ready),
    },
    {
        name: 'Opgehaald',
        row: OrderRow.PickedUp,
        view: paid(OrderState.PickedUp, { pickedUpAt: LATER }),
    },
    {
        name: 'Niet opgehaald, betaald',
        row: OrderRow.NotPickedUpPaid,
        view: paid(OrderState.NotPickedUp, { endedAt: LATER }),
    },
    {
        name: 'Niet opgehaald, niet betaald',
        row: OrderRow.NotPickedUpUnpaid,
        view: toPayInShop(OrderState.NotPickedUp, {
            endedAt: LATER,
            possible: PLACED_POSSIBLE,
        }),
    },
    {
        name: 'Wordt geannuleerd',
        row: OrderRow.CancelRequested,
        view: paid(OrderState.CancelRequested),
    },
    {
        name: 'Geannuleerd, nooit betaald',
        row: OrderRow.CancelledUnpaid,
        view: orderWith({
            endedAt: LATER,
            possible: PLACED_POSSIBLE,
            state: OrderState.Cancelled,
        }),
    },
    {
        name: 'Geannuleerd, geld onderweg',
        row: OrderRow.CancelledMoneyOnItsWay,
        view: cancelled(refund(RefundState.AtMollie)),
    },
    {
        name: 'Geannuleerd, geld terug',
        row: OrderRow.CancelledMoneyBack,
        view: cancelled(refund(RefundState.Done)),
    },
    {
        name: 'Geannuleerd, terugbetalen mislukt',
        row: OrderRow.CancelledRefundFailed,
        view: cancelled(refund(RefundState.Failed)),
    },
    {
        name: 'Betalen in de winkel, online betaling staat open',
        row: OrderRow.ReceivedToPayInShop,
        view: toPayInShop(OrderState.Received, {
            lastAttempt: attempt(PaymentState.Open),
        }),
    },
    {
        name: 'Betalen in de winkel, online betaling mislukt',
        row: OrderRow.ReceivedToPayInShop,
        view: toPayInShop(OrderState.Received, {
            lastAttempt: attempt(PaymentState.Failed),
        }),
    },
    {
        name: 'Klaar, betalen in de winkel',
        row: OrderRow.Ready,
        view: toPayInShop(OrderState.Ready),
    },
    {
        name: 'Zonder e-mailadres',
        row: OrderRow.ReceivedPaid,
        view: paid(OrderState.Received, {
            contact: {
                email: null,
                firstName: 'Sam',
                lastName: '',
                phone: '0612345678',
            },
            messagesBy: null,
        }),
    },
    {
        name: 'Verschil na een wijziging',
        row: OrderRow.ReceivedPaid,
        view: paid(OrderState.Received, {
            openCents: 550,
            paidCents: TOTAL_CENTS - 550,
            possible: { ...PLACED_POSSIBLE, pay: YES },
        }),
    },
    {
        name: 'Deel terugbetaald, ander moment',
        row: OrderRow.Preparing,
        view: paid(OrderState.Preparing, {
            payState: PayState.PartRefunded,
            pickupChanged: true,
            refunds: [
                refund(RefundState.Done, 500),
                refund(RefundState.AtMollie, 250),
            ],
        }),
    },
    {
        name: 'Dubbel betaald',
        row: OrderRow.ReceivedPaid,
        view: paid(OrderState.Received, { returnedCents: TOTAL_CENTS }),
    },
    {
        name: 'Dubbel betaald, nog niet terug',
        row: OrderRow.ReceivedPaid,
        view: paid(OrderState.Received, { returningCents: TOTAL_CENTS }),
    },
    {
        name: 'Betaling teruggehaald door de bank',
        row: OrderRow.PickedUp,
        view: paid(OrderState.PickedUp, {
            chargeback: { amountCents: TOTAL_CENTS, on: '2027-01-20' },
            payState: PayState.ChargedBack,
            pickedUpAt: LATER,
        }),
    },
    {
        name: 'Punten gespaard',
        row: OrderRow.PickedUp,
        view: paid(OrderState.PickedUp, {
            account: true,
            pickedUpAt: LATER,
            points: {
                earned: 25,
                expected: 0,
                givenBack: 0,
                spent: 0,
                takenOff: 0,
            },
        }),
    },
];
