import { type RefundPart, refundAmounts } from '@minomarkt/money';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import type { RefundTarget } from '@minomarkt/shared/shapes/refund';
import {
    AmountPart,
    AmountRowKind,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    ordered,
    paid,
    PATH_ORDER,
} from '../../../../../packages/money/tests/orders.ts';
import type {
    NewAmountRows,
    StoredRow,
} from '../../../src/workflows/place/write-amount-rows.ts';
import {
    leftAfterReversal,
    rowsOfChargeback,
} from '../../../src/workflows/refunds/book-chargeback.ts';
import { rowsOfRefund } from '../../../src/workflows/refunds/book-refund.ts';
import {
    refundedColumns,
    type RefundRow,
} from '../../../src/workflows/refunds/refund-shares.ts';

vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlert: vi.fn(),
}));
vi.mock('../../../src/workflows/messages/queue-message.ts', () => ({
    queueMessage: vi.fn(),
}));

const DAY = new Date('2027-01-09T12:00:00Z');
const LINES = ordered(PATH_ORDER);
const SOUP: RefundTarget = {
    what: 'lines',
    lines: [{ lineId: 'soup', pieces: 1 }],
};

function partOf(target: RefundTarget, owedCents = 0): RefundPart {
    const { parts } = refundAmounts({
        lines: LINES,
        target,
        owedCents,
        paymentsNewestFirst: [paid(2500)],
        points: { earned: 0, spent: 0 },
    });
    const [part] = parts;
    if (!part) {
        throw new Error('Nothing is refunded.');
    }
    return part;
}

function refundOf(
    id: string,
    { amountCents, lines, purpose }: RefundPart,
    changes: Partial<RefundRow> = {},
): RefundRow {
    return {
        id,
        order_id: 'order_invented',
        mollie_payment_id: 'payment',
        cash_payment_id: null,
        refund_id: null,
        mollie_refund_id: null,
        purpose,
        change_id: null,
        retry_of: null,
        amount_cents: amountCents,
        way: RefundWay.Online,
        key: `mino-refund:${id}`,
        state: RefundState.Requested,
        source: RefundSource.Staff,
        lines: lines as unknown as Record<string, unknown>,
        reason: null,
        person: null,
        requested_at: DAY,
        tried_at: null,
        accepted_at: null,
        done_at: null,
        failed_at: null,
        created_at: DAY,
        updated_at: DAY,
        deleted_at: null,
        ...changes,
    };
}

function store({ kind, rows, sourceId }: NewAmountRows): StoredRow[] {
    return rows.map((row) => ({
        id: `${kind}:${sourceId}:${row.vatRate}:${row.part}`,
        order_id: 'order_invented',
        kind,
        source_id: sourceId,
        vat_rate: row.vatRate,
        part: row.part,
        gross_cents: row.grossCents,
        package_cents: row.packageCents,
        coupon_cents: row.couponCents,
        points_cents: row.pointsCents,
        net_cents: row.netCents,
        base_cents: row.baseCents,
        vat_cents: row.vatCents,
        booked_on: '2027-01-09',
        tax_day: '2027-01-09',
        created_at: DAY,
        updated_at: DAY,
        deleted_at: null,
    }));
}

const SALE = store({
    orderId: 'order_invented',
    kind: AmountRowKind.Sale,
    sourceId: 'order_invented',
    rows: PATH_ORDER.rates,
    bookedOn: null,
    paidAfterHold: false,
});

function netAndVat(rows: readonly RateAmounts[]) {
    return rows.map(({ netCents, vatCents }) => [netCents, vatCents]);
}

describe('rowsOfRefund', () => {
    it('books a refund once, with another one in between (21)', () => {
        const first = refundOf('a', partOf(SOUP));
        const second = refundOf(
            'b',
            partOf({ what: 'amount', amountCents: 300 }),
        );
        const booked = rowsOfRefund(second, true, SALE);
        expect(netAndVat(booked.rows)).toEqual([[-300, -25]]);
        const stored = [...SALE, ...store(booked)];
        expect(rowsOfRefund(second, true, stored).rows).toEqual([]);
        const late = rowsOfRefund(first, true, stored);
        expect(netAndVat(late.rows)).toEqual([[-550, -45]]);
        expect(late.sourceId).toBe('a');
    });

    it('writes nothing for a difference (14)', () => {
        const part = partOf({ what: 'amount', amountCents: 550 }, 550);
        expect(part.purpose).toBe(RefundPurpose.Difference);
        expect(rowsOfRefund(refundOf('d', part), true, SALE).rows).toEqual([]);
    });

    it('writes nothing for a payment that went back by itself', () => {
        expect(
            rowsOfRefund(refundOf('p', partOf(SOUP)), false, SALE).rows,
        ).toEqual([]);
    });

    it('takes back exactly what it wrote when it fails, once (23)', () => {
        const refund = refundOf('a', partOf(SOUP));
        const stored = [...SALE, ...store(rowsOfRefund(refund, true, SALE))];
        const failed = {
            ...refund,
            state: RefundState.Failed,
            failed_at: new Date('2027-01-12T23:30:00Z'),
        };
        const opposite = rowsOfRefund(failed, true, stored);
        expect(opposite.kind).toBe(AmountRowKind.RefundFailed);
        expect(opposite.bookedOn).toBe('2027-01-13');
        expect(netAndVat(opposite.rows)).toEqual([[550, 45]]);
        expect(
            rowsOfRefund(failed, true, [...stored, ...store(opposite)]).rows,
        ).toEqual([]);
        expect(rowsOfRefund(failed, true, SALE).rows).toEqual([]);
    });
});

describe('refundedColumns', () => {
    const soup = {
        id: 'ordline_1',
        line_item_id: 'soup',
        part: AmountPart.Goods,
    };

    it('counts a refund from its request until it fails', () => {
        const refund = refundOf('a', partOf(SOUP));
        expect(refundedColumns(soup, [refund])).toMatchObject({
            refunded_amount: 1,
            refunded_net_cents: 550,
            refunded_vat_cents: 45,
        });
        expect(
            refundedColumns(soup, [{ ...refund, state: RefundState.Failed }]),
        ).toMatchObject({ refunded_amount: 0, refunded_net_cents: 0 });
    });
});

describe('rowsOfChargeback', () => {
    const chargeback = {
        id: 'chargeb_invented',
        mollie_id: 'chb_invented',
        mollie_payment_id: 'payment',
        amount_cents: 2500,
        charged_back_on: '2027-01-20',
        reversed_on: null,
        created_at: DAY,
        updated_at: DAY,
        deleted_at: null,
    };
    const book = (
        row: Parameters<typeof rowsOfChargeback>[0],
        stored: readonly StoredRow[],
    ) => rowsOfChargeback(row, 'order_invented', LINES, stored);

    it('books it on its day, and its return on that day (26)', () => {
        const booked = book(chargeback, SALE);
        expect(booked.bookedOn).toBe('2027-01-20');
        expect(netAndVat(booked.rows)).toEqual([[-2500, -206]]);
        const stored = [...SALE, ...store(booked)];
        expect(book(chargeback, stored).rows).toEqual([]);
        const back = book({ ...chargeback, reversed_on: '2027-02-10' }, stored);
        expect(back.kind).toBe(AmountRowKind.ChargebackReversed);
        expect(back.bookedOn).toBe('2027-02-10');
        expect(netAndVat(back.rows)).toEqual([[2500, 206]]);
    });

    it('never takes back more than still stands in the ledger', () => {
        const refund = rowsOfRefund(refundOf('a', partOf(SOUP)), true, SALE);
        const { rows } = book(chargeback, [...SALE, ...store(refund)]);
        expect(rows.reduce((sum, row) => sum + row.netCents, 0)).toBe(-1950);
    });

    it('writes nothing when it was reversed before it was booked', () => {
        expect(
            book({ ...chargeback, reversed_on: '2027-02-10' }, SALE).rows,
        ).toEqual([]);
    });
});

describe('what is left after a bank gives money back', () => {
    const payment = {
        chargedBackCents: 2500,
        isOnline: true,
        leftCents: 0,
        onTheWayCents: 0,
        paidAt: DAY,
        paidCents: 2500,
        paymentId: 'molpay_1',
        refundedCents: 0,
    };
    const chargeback = {
        amount_cents: 2500,
        mollie_payment_id: 'molpay_1',
        reversed_on: null,
    };

    it.each([
        ['nothing refunded', {}, chargeback, 2500],
        ['a part refunded before', { refundedCents: 700 }, chargeback, 1800],
        ['everything refunded before', { refundedCents: 2500 }, chargeback, 0],
        ['a refund on its way', { onTheWayCents: 2500 }, chargeback, 0],
        [
            'counted as given back already',
            { chargedBackCents: 0 },
            { ...chargeback, reversed_on: '2027-01-16' },
            2500,
        ],
    ])('%s', (_name, money, row, leftCents) => {
        expect(
            leftAfterReversal(
                { paymentsNewestFirst: [{ ...payment, ...money }] },
                row,
            ),
        ).toBe(leftCents);
    });
});
