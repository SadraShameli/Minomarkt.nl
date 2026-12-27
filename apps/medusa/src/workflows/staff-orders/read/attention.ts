import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AttentionKind,
    LatePayment,
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';

import { orderedLineOf } from '~/workflows/place/save-line-amounts';
import { stillOwedOf } from '~/workflows/refunds/refund-shares';
import { returnedCentsOwed } from '~/workflows/refunds/returned-money';

import type { AlertRow, OrderFacts } from './order-facts';
import { moneyForStaff, type RefundRow } from './order-money';

type Attention = OrderForStaff['attention'][number];

function pointOf(
    kind: AttentionKind,
    {
        amountCents = null,
        points = null,
    }: Partial<Pick<Attention, 'amountCents' | 'points'>> = {},
): Attention {
    return { kind, amountCents, points };
}

export function lateOf({
    booking,
    money: { online },
    record: { received_at: receivedAt },
}: Pick<OrderFacts, 'booking' | 'money' | 'record'>): LatePayment | null {
    if (booking === null) {
        return null;
    }
    const paidAt = online
        .filter(
            ({ outcome, paid_at, purpose }) =>
                outcome === PaymentOutcome.Booked &&
                purpose === PaymentPurpose.Order &&
                (receivedAt === null ||
                    paid_at === null ||
                    paid_at <= receivedAt),
        )
        .flatMap((payment) => payment.paid_at?.getTime() ?? []);
    if (
        paidAt.length > 0 &&
        Math.min(...paidAt) >= booking.starts_at.getTime()
    ) {
        return LatePayment.Over;
    }
    return booking.over_limit && booking.person === null
        ? LatePayment.Full
        : null;
}

function moneyBackCents({
    money,
    record: { state },
}: Pick<OrderFacts, 'money' | 'record'>): number {
    if (money.chargebacks.every(({ reversed_on }) => reversed_on === null)) {
        return 0;
    }
    const { leftToRefundCents, owedDifferenceCents } = moneyForStaff(
        state,
        money,
    );
    return state === OrderState.Cancelled
        ? leftToRefundCents
        : Math.min(owedDifferenceCents, returnedCentsOwed(money));
}

function failedRefundsOf({
    money,
    record,
}: Pick<OrderFacts, 'money' | 'record'>): RefundRow[] {
    const { lines, refunds } = money;
    const triedAgain = new Set(refunds.map((refund) => refund.retry_of));
    const ordered = lines.map(orderedLineOf);
    const { owedDifferenceCents } = moneyForStaff(record.state, money);
    return refunds.filter((refund) => {
        const isOfOrder =
            refund.lines !== null ||
            refund.purpose === RefundPurpose.Difference;
        return (
            refund.state === RefundState.Failed &&
            !triedAgain.has(refund.id) &&
            (!isOfOrder ||
                stillOwedOf(refund, refunds, ordered, owedDifferenceCents) > 0)
        );
    });
}

function shortageOf({ key }: AlertRow): number | null {
    const shortage = Number(key.split(':').at(-2));
    return Number.isSafeInteger(shortage) ? shortage : null;
}

export function attentionOf(facts: OrderFacts): Attention[] {
    const { alerts, booking, money, notes, record } = facts;
    const { chargebacks, online, refunds } = money;
    const isFinished = record.ended_at !== null;
    const late = isFinished ? null : lateOf(facts);
    const alertOf = (kind: AlertKind): AlertRow | undefined =>
        alerts.findLast((alert) => alert.kind === kind);
    const failedRefunds = failedRefundsOf(facts);
    const backCents = failedRefunds.length === 0 ? moneyBackCents(facts) : 0;
    const pointsShort = alertOf(AlertKind.PointsShort);
    const notReached = alertOf(AlertKind.SmsFailed);
    const isTold = notes.some(
        (note) =>
            notReached !== undefined &&
            note.person !== null &&
            note.created_at > notReached.created_at,
    );
    return [
        ...online
            .filter(({ outcome }) => outcome === PaymentOutcome.Shown)
            .map((payment) =>
                pointOf(AttentionKind.PaymentNotBooked, {
                    amountCents: payment.amount_cents,
                }),
            ),
        ...(late === null ? [] : [pointOf(AttentionKind.LatePayment)]),
        ...(!isFinished && alertOf(AlertKind.PaidOnlineAfterAll)
            ? [pointOf(AttentionKind.PaidOnlineAfterAll)]
            : []),
        ...chargebacks
            .filter((chargeback) => chargeback.reversed_on === null)
            .map((chargeback) =>
                pointOf(AttentionKind.Chargeback, {
                    amountCents: chargeback.amount_cents,
                }),
            ),
        ...(backCents > 0
            ? [pointOf(AttentionKind.MoneyBack, { amountCents: backCents })]
            : []),
        ...(!isFinished &&
        booking?.over_limit === true &&
        late !== LatePayment.Full
            ? [pointOf(AttentionKind.OverTheLimit)]
            : []),
        ...refunds
            .filter(({ state }) => OPEN_REFUNDS.includes(state))
            .map((refund) =>
                pointOf(AttentionKind.RefundWaiting, {
                    amountCents: refund.amount_cents,
                }),
            ),
        ...failedRefunds.map((refund) =>
            pointOf(AttentionKind.RefundFailed, {
                amountCents: refund.amount_cents,
            }),
        ),
        ...(pointsShort
            ? [
                  pointOf(AttentionKind.PointsShort, {
                      points: shortageOf(pointsShort),
                  }),
              ]
            : []),
        ...(alertOf(AlertKind.StockBelow)
            ? [pointOf(AttentionKind.StockShort)]
            : []),
        ...(!isFinished && alertOf(AlertKind.WelcomeTwice)
            ? [pointOf(AttentionKind.WelcomeTwice)]
            : []),
        ...(notReached && !isTold ? [pointOf(AttentionKind.CallCustomer)] : []),
    ];
}
