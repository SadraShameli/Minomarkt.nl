import {
    lineAmountsOf,
    type OrderedLine,
    refundAmounts,
    type RefundPart,
    withChargedBack,
} from '@minomarkt/money';
import { subtractRows } from '@minomarkt/money/src/columns';
import {
    afterRefund,
    ordered,
    paid,
    PATH_ORDER,
} from '@minomarkt/money/tests/orders';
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

import type {
    NewAmountRows,
    StoredRow,
} from '~/workflows/place/write-amount-rows';
import {
    leftAfterReversal,
    owedAfterReturn,
    rowsOfChargeback,
    rowsOfReturn,
    sharesToBook,
} from '~/workflows/refunds/book-chargeback';
import { rowsOfRefund } from '~/workflows/refunds/book-refund';
import {
    refundedColumns,
    type RefundRow,
    sharesAtBank,
} from '~/workflows/refunds/refund-shares';

vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
}));

const DAY = new Date('2027-01-09T12:00:00Z');
const LINES = ordered(PATH_ORDER);
const SOUP: RefundTarget = {
    what: 'lines',
    lines: [{ lineId: 'soup', pieces: 1 }],
};

function partOf(
    target: RefundTarget,
    owedCents = 0,
    lines = LINES,
): RefundPart {
    const { parts } = refundAmounts({
        lines,
        target,
        owedCents,
        paymentsNewestFirst: [paid(2500)],
        triedLines: [],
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
        lines,
        stock_back: null,
        stock_back_at: null,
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
        const soup = partOf(SOUP);
        const first = refundOf('a', soup);
        const second = refundOf(
            'b',
            partOf(
                { what: 'amount', amountCents: 300 },
                0,
                afterRefund(LINES, soup),
            ),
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
        lines: null,
        created_at: DAY,
        updated_at: DAY,
        deleted_at: null,
    };
    const book = (
        row: Parameters<typeof rowsOfChargeback>[0],
        stored: readonly StoredRow[],
    ) =>
        rowsOfChargeback(
            row,
            'order_invented',
            sharesToBook(row, LINES, stored),
            stored,
        );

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

    it('divides the second one over what the first left', () => {
        const first = { ...chargeback, amount_cents: 1000 };
        const shares = sharesToBook(first, LINES, SALE);
        const booked = rowsOfChargeback(first, 'order_invented', shares, SALE);
        const second = { ...chargeback, id: 'chargeb_second' };
        const rest = sharesToBook(second, withChargedBack(LINES, shares), [
            ...SALE,
            ...store(booked),
        ]);
        expect(shares.every(({ pieces }) => pieces === 0)).toBe(true);
        expect(subtractRows([...shares, ...rest], LINES)).toEqual([]);
    });

    it('books the shares it saved before the work stopped', () => {
        const shares = sharesToBook(
            { ...chargeback, amount_cents: 1000 },
            LINES,
            SALE,
        );
        const stopped = { ...chargeback, amount_cents: 1000, lines: shares };
        expect(
            sharesToBook(stopped, withChargedBack(LINES, shares), SALE),
        ).toEqual(shares);
    });

    it('counts a chargeback until the bank gives it back', () => {
        const shares = sharesToBook(chargeback, LINES, SALE);
        const standing = { lines: shares, reversed_on: null };
        expect(sharesAtBank([standing])).toEqual(shares);
        expect(
            sharesAtBank([{ ...standing, reversed_on: '2027-02-10' }]),
        ).toEqual([]);
    });

    it('writes nothing when it was reversed before it was booked', () => {
        expect(
            book({ ...chargeback, reversed_on: '2027-02-10' }, SALE).rows,
        ).toEqual([]);
    });
});

describe('rowsOfReturn', () => {
    const shares = LINES.filter(({ lineId }) => lineId === 'soup').map(
        (line) => ({ ...lineAmountsOf(line), pieces: 0 }),
    );
    const chargeback = {
        id: 'chargeb_returned',
        mollie_id: 'chb_returned',
        mollie_payment_id: 'payment',
        amount_cents: 550,
        charged_back_on: '2027-01-08',
        reversed_on: null,
        lines: shares,
        created_at: DAY,
        updated_at: DAY,
        deleted_at: null,
    };
    const booking = { bookedOn: '2027-02-10', orderId: 'order_invented' };
    const rowsFor = (lines: readonly OrderedLine[]) =>
        rowsOfReturn(chargeback, booking, lines, []).map(
            ({ bookedOn, kind, rows, sourceId }) => ({
                bookedOn,
                kind,
                sourceId,
                sums: rows.map(({ netCents, vatCents, vatRate }) => [
                    vatRate,
                    netCents,
                    vatCents,
                ]),
            }),
        );
    const booked = { bookedOn: '2027-02-10', sourceId: chargeback.id };

    it('writes nothing for an order that stayed the same', () => {
        expect(rowsFor(LINES)).toEqual([]);
    });

    it('takes a dish that is gone off, on the day of the bank', () => {
        const without = LINES.filter(({ lineId }) => lineId !== 'soup');
        expect(rowsFor(without)).toEqual([
            {
                ...booked,
                kind: AmountRowKind.Change,
                sums: [[900, -550, -45]],
            },
        ]);
    });

    it('sells the money again at the rate of another day', () => {
        const moved = LINES.map((line) => ({
            ...line,
            vatRate: 1000,
            vatCents: Math.round(line.netCents / 11),
        }));
        expect(rowsFor(moved)).toEqual([
            {
                ...booked,
                kind: AmountRowKind.Reversed,
                sums: [[900, -550, -45]],
            },
            { ...booked, kind: AmountRowKind.Sale, sums: [[1000, 550, 50]] },
        ]);
    });
});

describe('what the order owes after money of a bank came back', () => {
    const rowsOf = (...cents: number[]) =>
        cents.map((netCents) => ({
            rows: LINES.slice(0, 1).map((line) => ({ ...line, netCents })),
        }));

    it.each([
        ['a dish that is gone', 0, 0, 550],
        ['a dish that is gone, with an added one to pay', 300, 0, 250],
        ['a dish that is gone, partly paid back already', 0, 200, 350],
    ])('%s', (_name, openCents, differenceOnTheWayCents, owedCents) => {
        expect(
            owedAfterReturn(
                { differenceOnTheWayCents, openCents },
                { amount_cents: 2500 },
                rowsOf(2500, -550),
            ),
        ).toBe(owedCents);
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
