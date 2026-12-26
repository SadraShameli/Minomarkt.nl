import type { MedusaContainer } from '@medusajs/framework/types';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    RefundPurpose,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { LEDGER_MODULE } from '../../../../src/modules/ledger/index.ts';
import {
    readTax,
    readTaxReport,
} from '../../../../src/workflows/reports/read/tax.ts';
import { TaxCheckName } from '../../../../src/workflows/reports/read/tax-check.ts';
import { figuresOf, rowsOf, textOf } from './blocks.ts';
import {
    idOf,
    joinTables,
    type PretendOrder,
    pretendShop,
    type Tables,
    tablesOf,
} from './pretend-shop.ts';

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

const JANUARY = { from: '2027-01-01', to: '2027-01-31' };
const FEBRUARY = { from: '2027-02-01', to: '2027-02-28' };
const TOTAL = 'Totaal';

type Row = Readonly<Record<string, unknown>>;

function amountOf(row: Row, name: string): number {
    return Number(row[name]);
}

function shopWith(
    orders: readonly PretendOrder[],
    extra: Tables = {},
    changeInDatabase: (cents: number) => number = (cents) => cents,
): MedusaContainer {
    const tables = joinTables(
        {
            ...tablesOf(orders),
            RefundRecords: (tablesOf(orders).RefundRecords ?? []).map(
                (row) => ({
                    lines: null,
                    accepted_at: new Date('2027-01-20T12:00:00Z'),
                    failed_at: null,
                    ...row,
                }),
            ),
        },
        extra,
    );
    const shop = pretendShop(tables);
    const addUpTaxDays = async (from: string, to: string) =>
        (tables.AmountRows ?? [])
            .filter(
                ({ tax_day: day }) => String(day) >= from && String(day) <= to,
            )
            .map((row) => ({
                kind: row.kind,
                part: row.part,
                vatRate: row.vat_rate,
                netCents: changeInDatabase(amountOf(row, 'net_cents')),
                vatCents: amountOf(row, 'vat_cents'),
            }));
    return {
        resolve: (name: string) => {
            const service: object = shop.resolve(name);
            return name === LEDGER_MODULE
                ? new Proxy(service, {
                      get: (target, key) =>
                          key === 'addUpTaxDays'
                              ? addUpTaxDays
                              : Reflect.get(target, key),
                  })
                : service;
        },
    } as unknown as MedusaContainer;
}

const SOLD: PretendOrder = {
    number: 1001,
    dishes: [{ name: 'Soep', pieces: 1, cents: 1090, vatCents: 90 }],
    online: [{ cents: 1090 }],
    rows: [{ kind: AmountRowKind.Sale, cents: 1090, vatCents: 90 }],
};

const CANCELLED: PretendOrder = {
    number: 1002,
    state: OrderState.Cancelled,
    dishes: [{ name: 'Soep', pieces: 1, cents: 1090, vatCents: 90 }],
    online: [{ cents: 1090 }],
    refunds: [{ cents: 1090 }],
    rows: [
        { kind: AmountRowKind.Sale, cents: 1090, vatCents: 90 },
        { kind: AmountRowKind.Refund, cents: -1090, vatCents: -90 },
    ],
};

async function differencesOf(orders: readonly PretendOrder[]) {
    const { check } = await readTax(shopWith(orders), JANUARY);
    return check.differences.map(({ name, orderId }) => [orderId, name]);
}

describe('the tax report', () => {
    it('says that it is right, with what it counted', async () => {
        const report = await readTaxReport(
            shopWith([SOLD, CANCELLED]),
            JANUARY,
        );
        expect(report.dateName).toContain('Btw-dag');
        expect(textOf(report, 'Controle')).toBe(
            'Klopt: 2 bestellingen en 1 terugbetaling.',
        );
        expect(figuresOf(report, 'Bestellingen')).toMatchObject({
            'Bestellingen met een verkoop': 2,
            Terugbetalingen: 1,
        });
    });

    it('shows sale and refund of a cancelled order, together zero', async () => {
        const report = await readTaxReport(shopWith([CANCELLED]), JANUARY);
        const totalOf = (title: string) =>
            rowsOf(report, title).at(-1)?.slice(-3);
        expect(totalOf('Omzet per tarief')).toEqual([1090, 1000, 90]);
        expect(totalOf('Terugbetaald')).toEqual([-1090, -1000, -90]);
        expect(totalOf(TOTAL)).toEqual([0, 0, 0]);
    });

    it('keeps a refund of next month out of this month', async () => {
        const refundedLater: PretendOrder = {
            ...SOLD,
            dishes: [
                {
                    name: 'Soep',
                    pieces: 1,
                    cents: 1090,
                    refundedCents: 1090,
                },
            ],
            refunds: [{ cents: 1090 }],
            rows: [
                { kind: AmountRowKind.Sale, cents: 1090 },
                {
                    kind: AmountRowKind.Refund,
                    cents: -1090,
                    bookedOn: '2027-02-03',
                },
            ],
        };
        const shop = shopWith([refundedLater]);
        const january = await readTaxReport(shop, JANUARY);
        const february = await readTaxReport(shop, FEBRUARY);
        expect(rowsOf(january, TOTAL).at(-1)?.at(-3)).toBe(1090);
        expect(rowsOf(february, TOTAL).at(-1)?.at(-3)).toBe(-1090);
        expect(rowsOf(february, 'Correcties na afloop')).toEqual([
            ['#1001', '2027-02-03', 'Terugbetaling', 9, -1090, 0],
        ]);
    });

    it('gives each rate and the deposit an own row', async () => {
        const order: PretendOrder = {
            number: 1003,
            dishes: [{ name: 'Soep', pieces: 1, cents: 2320, vatCents: 190 }],
            online: [{ cents: 2320 }],
            rows: [
                { kind: AmountRowKind.Sale, cents: 1090, vatCents: 90 },
                {
                    kind: AmountRowKind.Sale,
                    cents: 1100,
                    vatCents: 100,
                    vatRate: 1000,
                },
                {
                    kind: AmountRowKind.Sale,
                    cents: 130,
                    part: AmountPart.Deposit,
                    vatRate: 0,
                },
            ],
        };
        const report = await readTaxReport(shopWith([order]), JANUARY);
        expect(
            rowsOf(report, TOTAL).map(([part, rate]) => [part, rate]),
        ).toEqual([
            ['Gerechten', 9],
            ['Gerechten', 10],
            ['Statiegeld', 0],
            ['Samen', null],
        ]);
    });

    it('divides everything over the ways of paying', async () => {
        const toPay: PretendOrder = {
            ...SOLD,
            number: 1004,
            online: [],
            way: WayToPay.Cash,
        };
        const report = await readTaxReport(shopWith([SOLD, toPay]), JANUARY);
        expect(figuresOf(report, 'Per betaalmethode')).toEqual({
            iDEAL: 1090,
            'Nog open': 1090,
            Samen: 2180,
        });
    });

    it('says "Klopt" after a cheaper order was paid back (16)', async () => {
        const cheaper: PretendOrder = {
            ...SOLD,
            dishes: [{ name: 'Soep', pieces: 1, cents: 790, vatCents: 65 }],
            refunds: [{ cents: 300, purpose: RefundPurpose.Difference }],
            rows: [
                { kind: AmountRowKind.Sale, cents: 1090, vatCents: 90 },
                { kind: AmountRowKind.Change, cents: -300, vatCents: -25 },
            ],
        };
        const report = await readTaxReport(shopWith([cheaper]), JANUARY);
        expect(textOf(report, 'Controle')).toBe(
            'Klopt: 1 bestelling en 1 terugbetaling.',
        );
        expect(
            figuresOf(report, 'Bestellingen'),
        ).toMatchObject({ 'Waarvan verschil na een wijziging': 1 });
    });

    it('gives zeros for a period without orders', async () => {
        const report = await readTaxReport(shopWith([]), JANUARY);
        expect(rowsOf(report, TOTAL)).toEqual([
            ['Samen', null, 0, 0, 0, 0, 0, 0, 0],
        ]);
    });
});

describe('the check', () => {
    const sale = { kind: AmountRowKind.Sale, cents: 1090, vatCents: 90 };

    it('finds a row with a wrong amount', async () => {
        const wrong = { ...SOLD, rows: [{ ...sale, cents: 1080 }] };
        expect(await differencesOf([wrong, CANCELLED])).toEqual([
            [idOf(1001), TaxCheckName.Net],
        ]);
    });

    it('finds a row with wrong VAT', async () => {
        const wrong = { ...SOLD, rows: [{ ...sale, vatCents: 91 }] };
        expect(await differencesOf([wrong])).toEqual([
            [idOf(1001), TaxCheckName.Vat],
        ]);
    });

    it('finds a sale that was written twice', async () => {
        const twice = { ...SOLD, rows: [sale, sale] };
        expect(await differencesOf([twice])).toEqual([
            [idOf(1001), TaxCheckName.Net],
            [idOf(1001), TaxCheckName.Vat],
        ]);
    });

    it('finds a refund that was left out', async () => {
        const missing = { ...CANCELLED, rows: [sale] };
        expect(await differencesOf([missing])).toEqual([
            [idOf(1002), TaxCheckName.Kept],
            [idOf(1002), TaxCheckName.Refunds],
        ]);
    });

    it('finds a sum that differs from the database', async () => {
        const { check, view } = await readTax(
            shopWith([SOLD], {}, (cents) => cents + 1),
            JANUARY,
        );
        expect(check.differences).toEqual([
            {
                expectedCents: 1091,
                foundCents: 1090,
                name: TaxCheckName.Sum,
                orderId: null,
            },
        ]);
        expect(textOf(view, 'Controle')).toContain('Let op');
        expect(rowsOf(view, 'Verschillen')).toHaveLength(1);
    });

    it('accepts an order that was not picked up and not paid', async () => {
        const left: PretendOrder = {
            ...SOLD,
            online: [],
            state: OrderState.NotPickedUp,
            way: WayToPay.Cash,
            rows: [
                sale,
                { kind: AmountRowKind.Reversed, cents: -1090, vatCents: -90 },
            ],
        };
        expect(await differencesOf([left])).toEqual([]);
    });
});
