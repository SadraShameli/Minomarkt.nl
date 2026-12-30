import {
    type AmountsInput,
    changeAmounts,
    type ChangedLine,
    type LedgerRow,
    moveAmounts,
    openRows,
    oppositeRows,
    refundAmounts,
    sumPerRate,
} from '@minomarkt/money';
import { subtractColumns } from '@minomarkt/money/src/columns';
import { cart, order } from '@minomarkt/money/tests/examples';
import {
    afterChange,
    afterRefund,
    ledger,
    ordered,
    PATH_DISH,
    PATH_ORDER,
} from '@minomarkt/money/tests/orders';
import type {
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import type { RefundTarget } from '@minomarkt/shared/shapes/refund';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    type RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    addUpMoney,
    type MoneyFacts,
    moneyPerPayment,
} from '~/workflows/place/read-order-money';
import {
    standingRows,
    type StoredRow,
    taxDayOf,
} from '~/workflows/place/write-amount-rows';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

type Money = readonly [
    ledgerCents: number,
    paidCents: number,
    backCents: number,
    openCents: number,
];

const ONE_MORE_SOUP = cart([PATH_DISH, order('soup', 2)]);
const WITHOUT_SOUP = cart([PATH_DISH]);
const WITHOUT_DISH = cart([order('soup')]);
const NOTHING_LEFT = cart([]);
const SOUP: RefundTarget = {
    what: 'lines',
    lines: [{ lineId: 'soup', pieces: 1 }],
};
const ALL: RefundTarget = { what: 'all' };

function amountOf(amountCents: number): RefundTarget {
    return { what: 'amount', amountCents };
}

interface Refund {
    id: string;
    amount_cents: number;
    cash_payment_id: string | null;
    mollie_payment_id: string | null;
    purpose: RefundPurpose;
    state: RefundState;
    lines: LineAmounts[];
    rows: RateAmounts[];
}

class PathOrder {
    state: OrderState = OrderState.WaitingForPayment;
    lines = ordered(PATH_ORDER);
    rows: LedgerRow[] = [];
    readonly #online: MoneyFacts['online'][number][] = [];
    readonly #cash: MoneyFacts['cash'][number][] = [];
    readonly #refunds: Refund[] = [];
    #chargebacks: MoneyFacts['chargebacks'][number][] = [];
    #moment = 0;

    get sums() {
        const ledgerCents = this.rows.reduce(
            (sum, { netCents }) => sum + netCents,
            0,
        );
        return addUpMoney({
            state: this.state,
            totalCents: this.lines.reduce(
                (sum, { netCents }) => sum + netCents,
                0,
            ),
            ledgerCents: this.rows.length === 0 ? null : ledgerCents,
            online: this.#online,
            cash: this.#cash,
            refunds: this.#refunds,
            bookedRefundIds: [],
            chargebacks: this.#chargebacks,
        });
    }

    #next(): Date {
        this.#moment += 1;
        return new Date(Date.UTC(2027, 0, 9, 12, this.#moment));
    }

    #book(kind: AmountRowKind, rows: readonly RateAmounts[]): void {
        const source = `source_${this.#next().toISOString()}`;
        this.rows.push(...ledger(kind, source, rows));
    }

    online(
        amountCents: number,
        outcome: PaymentOutcome = PaymentOutcome.Booked,
    ): string {
        const id = `online_${this.#online.length}`;
        const paidAt = this.#next();
        this.#online.push({
            attempt: this.#online.length + 1,
            id,
            amount_cents: amountCents,
            made_at: paidAt,
            paid_at: paidAt,
            outcome,
        });
        return id;
    }

    cash(amountCents: number): void {
        this.#cash.push({
            id: `cash_${this.#cash.length}`,
            amount_cents: amountCents,
            received_at: this.#next(),
            taken_back_at: null,
        });
    }

    takeCashBack(): void {
        const last = this.#cash.pop();
        if (last) {
            this.#cash.push({ ...last, taken_back_at: this.#next() });
        }
    }

    sale(): void {
        this.#book(AmountRowKind.Sale, sumPerRate(this.lines));
    }

    saleAgain(): void {
        const reversed = this.rows.filter(
            ({ kind }) => kind === AmountRowKind.Reversed,
        );
        this.#book(AmountRowKind.Sale, oppositeRows(reversed));
    }

    change(newOrder: AmountsInput): void {
        const { amounts, rows } = changeAmounts({
            lines: this.lines,
            packages: [],
            newOrder,
        });
        this.lines = afterChange(this.lines, amounts, newOrder.lines);
        if (this.rows.length > 0) {
            this.#book(AmountRowKind.Change, rows);
        }
    }

    request(
        target: RefundTarget,
        state: RefundState = RefundState.Requested,
    ): Refund[] {
        const { owedDifferenceCents, paymentsNewestFirst } = this.sums;
        const amounts = refundAmounts({
            lines: this.lines,
            target,
            owedCents: owedDifferenceCents,
            paymentsNewestFirst,
            triedLines: [],
        });
        this.lines = afterRefund(this.lines, amounts);
        const requested = amounts.parts.map((part, index) => {
            const isCash = part.paymentId.startsWith('cash');
            return {
                id: `refund_${this.#refunds.length + index}`,
                amount_cents: part.amountCents,
                cash_payment_id: isCash ? part.paymentId : null,
                mollie_payment_id: isCash ? null : part.paymentId,
                purpose: part.purpose,
                state,
                lines: part.lines,
                rows: part.rows,
            };
        });
        this.#refunds.push(...requested);
        return requested;
    }

    accept(refunds: readonly Refund[]): void {
        for (const refund of refunds) {
            refund.state = RefundState.AtMollie;
            this.#book(AmountRowKind.Refund, refund.rows);
        }
    }

    refund(target: RefundTarget): Refund[] {
        const requested = this.request(target);
        this.accept(requested);
        return requested;
    }

    fail(refunds: readonly Refund[]): void {
        for (const refund of refunds) {
            refund.state = RefundState.Failed;
            this.#book(AmountRowKind.RefundFailed, oppositeRows(refund.rows));
        }
        this.lines = this.lines.map((line) => {
            const shares = refunds
                .flatMap(({ lines }) => lines)
                .filter(({ lineId }) => lineId === line.lineId);
            return shares.reduce<ChangedLine>(
                (left, share) => ({
                    ...left,
                    refundedPieces: left.refundedPieces - share.pieces,
                    refunded: subtractColumns(left.refunded, share),
                }),
                line,
            );
        });
    }

    chargeBack(paymentId: string, amountCents: number): void {
        const { parts } = refundAmounts({
            lines: this.lines,
            target: amountOf(amountCents),
            owedCents: 0,
            paymentsNewestFirst: [{ paymentId, leftCents: amountCents }],
            triedLines: [],
        });
        this.#chargebacks.push({
            amount_cents: amountCents,
            mollie_payment_id: paymentId,
            reversed_on: null,
        });
        this.#book(
            AmountRowKind.Chargeback,
            parts.flatMap(({ rows }) => rows),
        );
    }

    reverseChargeback(): void {
        this.#chargebacks = this.#chargebacks.map((row) => ({
            ...row,
            reversed_on: '2027-02-09',
        }));
        this.#book(
            AmountRowKind.ChargebackReversed,
            oppositeRows(
                this.rows.filter(
                    ({ kind }) => kind === AmountRowKind.Chargeback,
                ),
            ),
        );
    }

    reverseOpen(): void {
        this.#book(
            AmountRowKind.Reversed,
            openRows(this.rows, this.sums.openCents),
        );
    }

    move(newRate: number): void {
        const moved = moveAmounts({
            atBank: [],
            lines: this.lines,
            rows: this.rows,
            newVatRates: new Map(
                this.lines.map(({ lineId }) => [lineId, newRate]),
            ),
        });
        this.lines = this.lines.map((line, index) => ({
            ...line,
            ...moved.lines[index],
        }));
        this.#book(AmountRowKind.Reversed, moved.reversedRows);
        this.#book(AmountRowKind.Sale, moved.saleRows);
    }
}

function check(path: PathOrder, expected: Money): void {
    const ledgerCents = path.rows.reduce(
        (sum, { netCents }) => sum + netCents,
        0,
    );
    const { backCents, openCents, paidCents } = path.sums;
    expect([ledgerCents, paidCents, backCents, openCents]).toEqual(expected);
    if (path.rows.length > 0) {
        expect(ledgerCents).toBe(paidCents - backCents + openCents);
    }
    for (const row of path.rows) {
        expect(row.netCents).toBe(row.baseCents + row.vatCents);
    }
}

function paidOnline(): PathOrder {
    const path = new PathOrder();
    path.online(2500);
    path.sale();
    path.state = OrderState.Received;
    check(path, [2500, 2500, 0, 0]);
    return path;
}

function toPayInShop(): PathOrder {
    const path = new PathOrder();
    path.sale();
    path.state = OrderState.Received;
    check(path, [2500, 0, 0, 2500]);
    return path;
}

function refundAll(path: PathOrder): void {
    path.refund(ALL);
    check(path, [0, 2500, 2500, 0]);
}

describe('ledger = paid - back + open', () => {
    it('holds while nobody paid (1, 2, 4, 5, 9, 37, 38, 39, 44)', () => {
        const path = new PathOrder();
        path.online(2500, PaymentOutcome.None);
        check(path, [0, 0, 0, 2500]);
        path.state = OrderState.PaymentExpired;
        check(path, [0, 0, 0, 2500]);
    });

    it('holds for a payment that is only shown (45)', () => {
        const path = new PathOrder();
        path.online(2000, PaymentOutcome.Shown);
        check(path, [0, 0, 0, 2500]);
    });

    it('holds for a payment that goes back by itself (3)', () => {
        const path = paidOnline();
        path.online(2500, PaymentOutcome.PaidBack);
        check(path, [2500, 2500, 0, 0]);
        refundAll(path);
    });

    it('holds for an unpaid cancel, and a payment after it (6, 27, 29)', () => {
        const path = new PathOrder();
        path.state = OrderState.CancelRequested;
        check(path, [0, 0, 0, 2500]);
        path.state = OrderState.Cancelled;
        path.online(2500, PaymentOutcome.PaidBack);
        check(path, [0, 0, 0, 0]);
    });

    it('holds for paying in the shop, and online after all (7 to 10)', () => {
        const path = toPayInShop();
        path.online(2500);
        check(path, [2500, 2500, 0, 0]);
    });

    it('holds for a dearer order (11, 12, 41)', () => {
        const path = paidOnline();
        path.change(ONE_MORE_SOUP);
        check(path, [3050, 2500, 0, 550]);
        path.online(550);
        check(path, [3050, 3050, 0, 0]);
        path.refund(ALL);
        check(path, [0, 3050, 3050, 0]);
    });

    it('holds for a difference that was never collected (13)', () => {
        const path = paidOnline();
        path.change(ONE_MORE_SOUP);
        path.reverseOpen();
        check(path, [2500, 2500, 0, 0]);
        path.saleAgain();
        path.cash(550);
        check(path, [3050, 3050, 0, 0]);
    });

    it('holds for a cheaper order and a cancel (14)', () => {
        const path = paidOnline();
        path.change(WITHOUT_SOUP);
        check(path, [1950, 2500, 0, -550]);
        path.refund(amountOf(550));
        check(path, [1950, 2500, 550, 0]);
        refundAll(path);
    });

    it('holds when that refund fails (15)', () => {
        const path = paidOnline();
        path.change(WITHOUT_SOUP);
        path.fail(path.refund(amountOf(550)));
        check(path, [1950, 2500, 0, -550]);
        refundAll(path);
    });

    it('holds for a changed cash order (16, 17)', () => {
        const dearer = toPayInShop();
        dearer.change(ONE_MORE_SOUP);
        check(dearer, [3050, 0, 0, 3050]);
        dearer.cash(3050);
        check(dearer, [3050, 3050, 0, 0]);
        const empty = toPayInShop();
        empty.change(NOTHING_LEFT);
        check(empty, [0, 0, 0, 0]);
    });

    it('holds for a change while waiting (18)', () => {
        const path = new PathOrder();
        path.change(WITHOUT_SOUP);
        check(path, [0, 0, 0, 1950]);
        path.online(1950);
        path.sale();
        check(path, [1950, 1950, 0, 0]);
    });

    it('holds for refunds, also refused or by hand (19, 20, 24, 25)', () => {
        const path = paidOnline();
        path.request(SOUP, RefundState.Failed);
        path.lines = ordered(PATH_ORDER);
        check(path, [2500, 2500, 0, 0]);
        path.refund(SOUP);
        check(path, [1950, 2500, 550, 0]);
        path.refund(amountOf(1000));
        check(path, [950, 2500, 1550, 0]);
        refundAll(path);
    });

    it('holds while a refund is on the way (21, 22)', () => {
        const path = paidOnline();
        const first = path.request(SOUP);
        check(path, [2500, 2500, 0, 0]);
        expect(path.sums.onTheWayCents).toBe(550);
        expect(path.sums.leftToRefundCents).toBe(1950);
        path.refund(amountOf(300));
        check(path, [2200, 2500, 300, 0]);
        path.accept(first);
        check(path, [1650, 2500, 850, 0]);
        expect(path.sums.onTheWayCents).toBe(0);
    });

    it('holds for a refund that fails later (23)', () => {
        const path = paidOnline();
        const refunds = path.refund(SOUP);
        path.fail(refunds);
        check(path, [2500, 2500, 0, 0]);
        refundAll(path);
    });

    it('holds for a chargeback and its return (26)', () => {
        const path = paidOnline();
        path.chargeBack('online_0', 2500);
        check(path, [0, 2500, 2500, 0]);
        expect(path.sums.leftToRefundCents).toBe(0);
        path.reverseChargeback();
        check(path, [2500, 2500, 0, 0]);
    });

    it('owes a cancelled order what the bank gave back, until it is sent', () => {
        const path = paidOnline();
        path.chargeBack('online_0', 2500);
        path.state = OrderState.Cancelled;
        expect(path.sums.owedCents).toBe(0);
        path.reverseChargeback();
        expect(path.sums).toMatchObject({ openCents: 0, owedCents: 2500 });
        const refunds = path.request(amountOf(2500));
        expect(path.sums.owedCents).toBe(0);
        path.accept(refunds);
        expect(path.sums.owedCents).toBe(0);
    });

    it('holds for a cancel, also after a payment meanwhile (28, 30, 32)', () => {
        const path = paidOnline();
        path.state = OrderState.CancelRequested;
        refundAll(path);
        path.state = OrderState.Cancelled;
        check(path, [0, 2500, 2500, 0]);
    });

    it('holds for a cash order that is cancelled (31)', () => {
        const path = toPayInShop();
        path.reverseOpen();
        check(path, [0, 0, 0, 0]);
    });

    it('holds for not picked up, and later after all (33 to 35)', () => {
        const cash = toPayInShop();
        cash.reverseOpen();
        check(cash, [0, 0, 0, 0]);
        cash.saleAgain();
        cash.cash(2500);
        check(cash, [2500, 2500, 0, 0]);
        const online = paidOnline();
        online.reverseOpen();
        check(online, [2500, 2500, 0, 0]);
    });

    it('holds for an order with nothing to pay (36)', () => {
        const path = new PathOrder();
        path.lines = path.lines.map((line) => ({
            ...line,
            pointsCents: line.grossCents,
            netCents: 0,
            baseCents: 0,
            vatCents: 0,
        }));
        path.sale();
        check(path, [0, 0, 0, 0]);
        expect(path.rows).toEqual([
            expect.objectContaining({ grossCents: 2500, pointsCents: 2500 }),
        ]);
    });

    it('holds for a move to another percentage (40)', () => {
        const path = paidOnline();
        path.move(1000);
        check(path, [2500, 2500, 0, 0]);
        refundAll(path);
    });

    it('holds for a step that is put back (42, 43)', () => {
        const path = toPayInShop();
        path.cash(2500);
        check(path, [2500, 2500, 0, 0]);
        path.takeCashBack();
        check(path, [2500, 0, 0, 2500]);
        path.cash(2500);
        check(path, [2500, 2500, 0, 0]);
    });

    it('holds for a change after a refund (46, 47)', () => {
        const dearer = paidOnline();
        dearer.refund(SOUP);
        dearer.change(ONE_MORE_SOUP);
        check(dearer, [2500, 2500, 550, 550]);
        const cheaper = paidOnline();
        cheaper.refund(amountOf(300));
        cheaper.change(WITHOUT_DISH);
        check(cheaper, [484, 2500, 300, -1716]);
        cheaper.refund(amountOf(1716));
        check(cheaper, [484, 2500, 2016, 0]);
        refundAll(cheaper);
    });
});

describe('moneyPerPayment', () => {
    it('puts the later payment first, also in the same second (31)', () => {
        const paidAt = new Date('2027-01-09T12:00:00.000Z');
        const online = ['molpay_z', 'molpay_a'].map((id, index) => ({
            attempt: index + 1,
            id,
            amount_cents: 1000,
            made_at: paidAt,
            outcome: PaymentOutcome.Booked,
            paid_at: paidAt,
        }));
        const newestFirst = (rows: typeof online) =>
            moneyPerPayment({
                cash: [],
                chargebacks: [],
                online: rows,
                refunds: [],
            }).map(({ paymentId }) => paymentId);
        expect(newestFirst(online)).toEqual(['molpay_a', 'molpay_z']);
        expect(newestFirst(online.toReversed())).toEqual([
            'molpay_a',
            'molpay_z',
        ]);
    });
});

describe('taxDayOf', () => {
    const question = {
        bookedOn: '2027-01-02',
        dayOfOrder: '2026-12-30',
        dayOfSale: null,
        paidAfterHold: false,
    };

    it('is the day of the order for its first sale', () => {
        expect(taxDayOf({ ...question, kind: AmountRowKind.Sale })).toBe(
            '2026-12-30',
        );
    });

    it.each([
        ['a late payment', { paidAfterHold: true }],
        ['a second sale', { dayOfSale: '2026-12-30' }],
    ])('is the later day for %s', (_name, changes) => {
        const sale = { ...question, ...changes, kind: AmountRowKind.Sale };
        expect(taxDayOf(sale)).toBe('2027-01-02');
        expect(taxDayOf({ ...sale, dayOfOrder: '2027-01-05' })).toBe(
            '2027-01-05',
        );
    });

    it.each([
        AmountRowKind.Refund,
        AmountRowKind.RefundFailed,
        AmountRowKind.Chargeback,
        AmountRowKind.ChargebackReversed,
    ])('is the booked day for %s', (kind) => {
        expect(taxDayOf({ ...question, dayOfOrder: '2027-01-05', kind })).toBe(
            '2027-01-02',
        );
    });

    it.each([
        ['2027-01-04', '2027-01-04'],
        ['2026-12-30', '2027-01-02'],
    ])('takes a sale of %s back on %s', (dayOfSale, taxDay) => {
        expect(
            taxDayOf({ ...question, dayOfSale, kind: AmountRowKind.Reversed }),
        ).toBe(taxDay);
    });
});

describe('standingRows', () => {
    function stored(kind: AmountRowKind, sourceId: string): StoredRow {
        const day = new Date('2027-01-09T12:00:00Z');
        return {
            id: `${kind}:${sourceId}`,
            order_id: 'order_invented',
            kind,
            source_id: sourceId,
            vat_rate: 900,
            part: AmountPart.Goods,
            gross_cents: 100,
            package_cents: 0,
            coupon_cents: 0,
            points_cents: 0,
            net_cents: 100,
            base_cents: 92,
            vat_cents: 8,
            booked_on: '2027-01-09',
            tax_day: '2027-01-09',
            created_at: day,
            updated_at: day,
            deleted_at: null,
        };
    }

    it('leaves out what was undone, only of the same kind', () => {
        const rows = [
            stored(AmountRowKind.Sale, 'move'),
            stored(AmountRowKind.Reversed, 'move'),
            stored(AmountRowKind.Sale, 'move:undone'),
            stored(AmountRowKind.Sale, 'move:1'),
        ];
        expect(standingRows(rows).map(({ id }) => id)).toEqual([
            'reversed:move',
            'sale:move:1',
        ]);
    });
});
