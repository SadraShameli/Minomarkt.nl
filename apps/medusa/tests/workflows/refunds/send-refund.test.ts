import { shareOfLines, sumPerRate, withChargedBack } from '@minomarkt/money';
import { subtractRows } from '@minomarkt/money/src/columns';
import { order } from '@minomarkt/money/tests/examples';
import {
    ordered,
    PATH_ORDER,
    pathAmounts,
} from '@minomarkt/money/tests/orders';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import { addUpMoney } from '~/workflows/place/read-order-money';
import { type RefundRow, stillOwedOf } from '~/workflows/refunds/refund-shares';
import {
    divideRefund,
    recordsOf,
    targetOf,
} from '~/workflows/refunds/save-refund-records';
import {
    answerOf,
    awaitsDifference,
    canGoThroughMedusa,
    equalRefundWaitsUntil,
    leftAtMedusa,
    RefundAnswer,
} from '~/workflows/refunds/send-refund';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: vi.fn(),
}));

const NOW = new Date('2027-01-09T12:00:00Z');
const LINES = ordered(PATH_ORDER);

function refund(changes: Partial<RefundRow> = {}): RefundRow {
    return {
        id: 'refrec_a',
        order_id: 'order_invented',
        mollie_payment_id: 'molpay_1',
        cash_payment_id: null,
        refund_id: null,
        mollie_refund_id: null,
        purpose: RefundPurpose.Order,
        change_id: null,
        retry_of: null,
        amount_cents: 300,
        way: RefundWay.Online,
        key: 'mino-refund:refrec_a',
        state: RefundState.Requested,
        source: RefundSource.Staff,
        lines: null,
        stock_back: null,
        stock_back_at: null,
        reason: null,
        person: null,
        requested_at: NOW,
        tried_at: null,
        accepted_at: null,
        done_at: null,
        failed_at: null,
        created_at: NOW,
        updated_at: NOW,
        deleted_at: null,
        ...changes,
    };
}

function money(
    ledgerCents: number,
    payments: readonly number[],
    refunds: readonly RefundRow[] = [],
    bookedRefundIds: readonly string[] = [],
) {
    return addUpMoney({
        state: OrderState.Received,
        totalCents: 2500,
        ledgerCents,
        online: payments.map((amount, index) => ({
            attempt: index + 1,
            id: `molpay_${index + 1}`,
            amount_cents: amount,
            made_at: NOW,
            paid_at: new Date(NOW.getTime() + index),
            outcome: PaymentOutcome.Booked,
        })),
        cash: [],
        refunds,
        bookedRefundIds,
        chargebacks: [],
    });
}

function problemOf(work: () => unknown) {
    try {
        work();
    } catch (error) {
        return readProblem(error);
    }
    return null;
}

function amount(amountCents: number) {
    return { what: 'amount', amountCents } as const;
}

describe('recordsOf', () => {
    it('gives every record of one refund the same moment', () => {
        const paid = money(2500, [2000, 500]);
        const { parts } = divideRefund(amount(2400), paid, LINES);
        const records = recordsOf(
            {
                orderId: 'order_invented',
                person: null,
                reason: '',
                source: RefundSource.System,
            },
            parts,
            paid,
        );
        const [first, second] = records;
        expect(records).toHaveLength(2);
        expect(first?.id).not.toBe(second?.id);
        expect(first?.requested_at).toBeInstanceOf(Date);
        expect(second?.requested_at).toBe(first?.requested_at);
    });
});

describe('a refund that is in the ledger, but without its answer', () => {
    const { amount_cents: refundCents, id } = refund();

    it('is not owed a second time as a difference', () => {
        expect(
            money(2500 - refundCents, [2500], [refund()], [id]),
        ).toMatchObject({
            onTheWayCents: refundCents,
            openCents: 0,
            owedDifferenceCents: 0,
        });
    });

    it('leaves the next refund with the purpose order', () => {
        const { parts } = divideRefund(
            amount(100),
            money(2500 - refundCents, [2500], [refund()], [id]),
            LINES,
        );
        expect(parts.map(({ purpose }) => purpose)).toEqual([
            RefundPurpose.Order,
        ]);
    });
});

describe('divideRefund', () => {
    it('takes the newest payment first, each up to what is left', () => {
        const { parts } = divideRefund(
            amount(2400),
            money(2500, [2000, 500]),
            LINES,
        );
        expect(
            parts.map(({ amountCents, paymentId }) => [paymentId, amountCents]),
        ).toEqual([
            ['molpay_2', 500],
            ['molpay_1', 1900],
        ]);
    });

    it('pays what a cheaper order is owed first (15)', () => {
        const { parts } = divideRefund(amount(700), money(1950, [2500]), LINES);
        expect(
            parts.map(({ amountCents, purpose }) => [purpose, amountCents]),
        ).toEqual([
            [RefundPurpose.Difference, 550],
            [RefundPurpose.Order, 150],
        ]);
    });

    it('pays only what is still owed when the job asks for it', () => {
        const asked = {
            amountCents: 550,
            onlyOwed: true,
            orderId: 'order_invented',
            person: null,
            reason: '',
            source: RefundSource.System,
        } as const;
        const owed = money(1950, [2500]);
        expect(targetOf(asked, owed)).toEqual(amount(550));
        const onTheWay = refund({
            amount_cents: 550,
            purpose: RefundPurpose.Difference,
        });
        const paidMeanwhile = money(1950, [2500], [onTheWay]);
        expect(targetOf(asked, paidMeanwhile)).toEqual(amount(0));
    });

    it('does not pay a difference twice while it is on the way', () => {
        const onTheWay = refund({
            amount_cents: 550,
            purpose: RefundPurpose.Difference,
        });
        const { parts } = divideRefund(
            amount(100),
            money(1950, [2500], [onTheWay]),
            LINES,
        );
        expect(parts.map(({ purpose }) => purpose)).toEqual([
            RefundPurpose.Order,
        ]);
    });

    it('refuses more than is left, also with a refund on the way', () => {
        const facts = money(2500, [2500], [refund({ amount_cents: 1000 })]);
        expect(
            problemOf(() => divideRefund(amount(1501), facts, LINES)),
        ).toEqual({
            code: ProblemCode.RefundTooMuch,
            values: { maximumCents: 1500 },
        });
    });

    it('refuses more pieces than are left', () => {
        const target = {
            what: 'lines',
            lines: [{ lineId: 'soup', pieces: 2 }],
        } as const;
        expect(
            problemOf(() =>
                divideRefund(
                    { ...target, lines: [...target.lines] },
                    money(2500, [2500]),
                    LINES,
                ),
            )?.code,
        ).toBe(ProblemCode.RefundTooMuch);
    });
});

describe('leftAtMedusa', () => {
    const payment = {
        data: {},
        captures: [{ amount: '25' }],
        refunds: [
            { id: 'ref_1', amount: '5.5', idempotency_key: 'mino-refund:old' },
            { id: 'ref_2', amount: '3', idempotency_key: 'mino-refund:new' },
        ],
    };

    it('still counts a refund that Mollie failed later (15, 23)', () => {
        expect(leftAtMedusa(payment, new Set())).toBe(1650);
    });

    it('leaves out a refund of ours that has no answer yet (21)', () => {
        expect(leftAtMedusa(payment, new Set(['mino-refund:new']))).toBe(1950);
    });
});

describe('canGoThroughMedusa', () => {
    const key = 'mino-refund:new';
    const atMedusa = (amounts: readonly string[], ofRefund: string) => ({
        data: {},
        captures: [{ amount: '25' }],
        refunds: amounts.map((amount) => ({
            id: `ref_${amount}`,
            amount,
            idempotency_key: ofRefund,
        })),
    });
    const isPossible = (
        amounts: readonly string[],
        amountCents: number,
        ofRefund = key,
    ) =>
        canGoThroughMedusa(
            atMedusa(amounts, ofRefund),
            { amount_cents: amountCents, key },
            2500,
            new Set([key]),
        );

    it('sends a new refund through Medusa', () => {
        expect(isPossible([], 2500)).toBe(true);
    });

    it('repeats a part that Medusa already has', () => {
        expect(isPossible(['3'], 300)).toBe(true);
    });

    it('resumes a full refund at Medusa with its existing key', () => {
        expect(isPossible(['25'], 2500)).toBe(true);
    });

    it('goes around Medusa when others are on their way there', () => {
        expect(
            canGoThroughMedusa(
                atMedusa(['20'], 'mino-refund:other'),
                { amount_cents: 2500, key },
                2500,
                new Set([key, 'mino-refund:other']),
            ),
        ).toBe(false);
    });

    it('goes around Medusa when it already gave everything (32)', () => {
        expect(isPossible(['25'], 2500, 'mino-refund:old')).toBe(false);
    });
});

describe('a price reduction before another refund', () => {
    const difference = refund({
        id: 'refrec_change',
        purpose: RefundPurpose.Difference,
        amount_cents: 500,
    });
    it.each([RefundState.Requested, RefundState.Waiting])(
        'keeps the order refund queued while the difference is %s',
        (state) => {
            expect(awaitsDifference(refund(), [{ ...difference, state }])).toBe(
                true,
            );
            expect(awaitsDifference(difference, [difference])).toBe(false);
        },
    );
    it('releases the order refund after acceptance or refusal', () => {
        for (const state of [
            RefundState.AtMollie,
            RefundState.Done,
            RefundState.Failed,
        ]) {
            expect(awaitsDifference(refund(), [{ ...difference, state }])).toBe(
                false,
            );
        }
        expect(
            awaitsDifference(refund(), [{ ...difference, order_id: 'other' }]),
        ).toBe(false);
    });
});

describe('equalRefundWaitsUntil', () => {
    const accepted = refund({
        id: 'refrec_b',
        state: RefundState.AtMollie,
        accepted_at: new Date('2027-01-09T11:30:00Z'),
    });

    it('waits an hour after an equal refund of that payment (22)', () => {
        expect(equalRefundWaitsUntil(refund(), [accepted], NOW)).toEqual(
            new Date('2027-01-09T12:30:00Z'),
        );
    });

    it.each([
        ['another amount', { amount_cents: 301 }],
        ['another payment', { mollie_payment_id: 'molpay_2' }],
        ['an hour ago', { accepted_at: new Date('2027-01-09T11:00:00Z') }],
        ['no answer', { accepted_at: null }],
        ['itself', { id: 'refrec_a' }],
    ])('does not wait for %s', (_name, changes) => {
        expect(
            equalRefundWaitsUntil(refund(), [{ ...accepted, ...changes }], NOW),
        ).toBeNull();
    });
});

describe('answerOf', () => {
    it.each([
        [ProblemCode.RefundRefused, RefundAnswer.Refused],
        [ProblemCode.RefundWaiting, RefundAnswer.Waiting],
        [ProblemCode.PaymentUnanswered, RefundAnswer.NoAnswer],
        [ProblemCode.Busy, RefundAnswer.NoAnswer],
    ])('reads %s as %s', (code, answer) => {
        let thrown: unknown;
        try {
            throwProblem(code, {});
        } catch (error) {
            thrown = error;
        }
        expect(answerOf(thrown)).toBe(answer);
    });

    it('never calls an unknown fault refused', () => {
        expect(answerOf(new Error('Invented fault'))).toBe(
            RefundAnswer.NoAnswer,
        );
    });
});

describe('a new try', () => {
    it('pays the dishes of the refund that failed', () => {
        const dinner = ordered(
            pathAmounts(
                order('grill', 2, { dishCents: 1500 }),
                order('beer', 1),
            ),
        );
        const paid = money(3370, [3370]);
        const first = divideRefund(
            { what: 'lines', lines: [{ lineId: 'beer', pieces: 1 }] },
            paid,
            dinner,
        );
        const again = divideRefund(amount(370), paid, dinner, first.lines);
        expect(again).toEqual(first);
        expect(again.rates).toMatchObject([
            { vatRate: 2100, netCents: 370, vatCents: 64 },
        ]);
    });
});

describe('a new try after a chargeback', () => {
    it('may still pay the whole dish, and ends both rates at zero', () => {
        const amounts = pathAmounts(order('grill'), order('beer'));
        const lines = ordered(amounts);
        const paid = money(1615, [1245, 370]);
        const { lines: tried } = divideRefund(
            { what: 'lines', lines: [{ lineId: 'beer', pieces: 1 }] },
            paid,
            lines,
        );
        const old = refund({
            amount_cents: 370,
            failed_at: NOW,
            lines: tried,
            state: RefundState.Failed,
        });
        const atBank = shareOfLines(lines, 1245).map((share) => ({
            ...share,
            pieces: 0,
        }));
        const left = withChargedBack(lines, atBank);
        const { amountCents, rates } = divideRefund(
            amount(370),
            money(370, [370]),
            left,
            tried,
        );
        expect(amountCents).toBe(370);
        expect(stillOwedOf(old, [old], left, 0)).toBe(370);
        expect(
            subtractRows(amounts.rates, [...sumPerRate(atBank), ...rates]),
        ).toEqual([]);
    });
});

describe('stillOwedOf', () => {
    const FAILED_AT = new Date('2027-01-10T12:00:00Z');
    const soup = LINES.find(({ lineId }) => lineId === 'soup');
    const failed = refund({
        amount_cents: 550,
        state: RefundState.Failed,
        failed_at: FAILED_AT,
        lines: soup === undefined ? [] : [soup],
    });
    const difference = refund({
        id: 'refrec_difference',
        purpose: RefundPurpose.Difference,
        amount_cents: 550,
        state: RefundState.AtMollie,
        requested_at: new Date('2027-01-11T12:00:00Z'),
    });

    it('is the whole amount when nothing changed since', () => {
        expect(stillOwedOf(failed, [failed], LINES, 0)).toBe(550);
    });

    it('is nothing when the dish went off the order since', () => {
        const withoutSoup = LINES.filter(({ lineId }) => lineId !== 'soup');
        expect(stillOwedOf(failed, [failed], withoutSoup, 0)).toBe(0);
    });

    it('is nothing when a change paid that money back already', () => {
        expect(stillOwedOf(failed, [failed, difference], LINES, 0)).toBe(0);
        expect(stillOwedOf(failed, [failed], LINES, 550)).toBe(0);
    });

    it('does not count what went back before it failed, or failed', () => {
        const earlier = {
            ...difference,
            requested_at: new Date('2027-01-09T12:00:00Z'),
        };
        const refused = { ...difference, state: RefundState.Failed };
        expect(stillOwedOf(failed, [failed, earlier, refused], LINES, 0)).toBe(
            550,
        );
    });

    it('is at most the difference that is open now', () => {
        const old = { ...failed, purpose: RefundPurpose.Difference };
        expect(stillOwedOf(old, [old], LINES, 200)).toBe(200);
        expect(stillOwedOf(old, [old], LINES, 0)).toBe(0);
    });
});
