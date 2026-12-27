import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { CompanySettings } from '@minomarkt/shared/settings/company';
import {
    AmountPart,
    AmountRowKind,
    OrderState,
    RefundPurpose,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Period } from '~/workflows/reports/read/period';
import { readTax } from '~/workflows/reports/read/tax';
import { CheckedAmount } from '~/workflows/reports/read/tax-check';

import {
    figuresOf,
    NAMES_WHAT_COUNTS,
    rowsOf,
    textOf,
    titlesOf,
} from './blocks.ts';
import {
    idOf,
    type PretendOrder,
    type PretendRow,
    pretendShop,
    type Tables,
    tablesOf,
} from './pretend-shop.ts';

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

const { Change, Chargeback, Refund, Reversed, Sale } = AmountRowKind;
const JANUARY = { from: '2027-01-01', to: '2027-01-31' };
const FEBRUARY = { from: '2027-02-01', to: '2027-02-28' };
const MARCH = { from: '2027-03-01', to: '2027-03-31' };
const QUARTER = { from: '2027-01-01', to: '2027-03-31' };
const TOTAL = 'Totaal, grondslag en btw om aan te geven';
const NOW = new Date('2027-04-01T10:00:00.000Z');

const CENTS = ['net_cents', 'base_cents', 'vat_cents'] as const;

type Sums = Record<(typeof CENTS)[number], number> & { order_id: string };

function sumsInDatabase(tables: Tables, [from, to]: readonly string[]): Sums[] {
    const sums = new Map<string, Sums>();
    for (const row of tables.AmountRows ?? []) {
        const taxDay = String(row.tax_day);
        if (taxDay >= String(from) && taxDay <= String(to)) {
            const orderId = String(row.order_id);
            const own = sums.get(orderId) ?? {
                order_id: orderId,
                net_cents: 0,
                base_cents: 0,
                vat_cents: 0,
            };
            for (const column of CENTS) {
                own[column] += Number(row[column]);
            }
            sums.set(orderId, own);
        }
    }
    return [...sums.values()];
}

function shopOf(
    orders: readonly PretendOrder[],
    change: (sums: Sums[]) => Sums[] = (sums) => sums,
): MedusaContainer {
    const tables = tablesOf(orders);
    const shop = pretendShop(tables);
    const raw = async (_sql: string, values: string[]) => ({
        rows: change(sumsInDatabase(tables, values)),
    });
    return {
        resolve: (name: string) =>
            name === ContainerRegistrationKeys.PG_CONNECTION
                ? { raw }
                : shop.resolve(name),
    } as unknown as MedusaContainer;
}

async function report(
    orders: readonly PretendOrder[],
    period: Period = JANUARY,
) {
    return (await readTax(shopOf(orders), period, NOW)).view;
}

const low = (cents: number, vatCents: number, more: object = {}) => ({
    kind: Sale,
    cents,
    vatCents,
    ...more,
});

const PAID: PretendOrder = {
    number: 1,
    dishes: [
        { name: 'Pizza', pieces: 1, cents: 1090, vatCents: 90 },
        { name: 'Wijn', pieces: 1, cents: 1210, vatCents: 210 },
    ],
    rows: [
        low(1090, 90, { packageCents: 50 }),
        low(1210, 210, { vatRate: 2100 }),
    ],
    online: [{ cents: 2300 }],
};

const REFUNDED: PretendOrder = {
    ...PAID,
    dishes: [
        {
            name: 'Pizza',
            pieces: 1,
            cents: 1090,
            vatCents: 90,
            refunded: 1,
            refundedCents: 1090,
            refundedVatCents: 90,
        },
        { name: 'Wijn', pieces: 1, cents: 1210, vatCents: 210 },
    ],
    refunds: [{ cents: 1090, acceptedAt: '2027-02-03T10:00:00.000Z' }],
    rows: [
        ...(PAID.rows ?? []),
        { kind: Refund, cents: -1090, vatCents: -90, bookedOn: '2027-02-03' },
    ],
};

beforeEach(() => {
    readSettings.mockReset().mockResolvedValue(
        CompanySettings.parse({
            kvk: '00000000',
            legalName: 'Voorbeeldwinkel',
            vat: 'NL000000000B00',
        }),
    );
});

describe('the tax report', () => {
    it('shows each rate with its discounts and names the shop', async () => {
        const january = await report([PAID]);
        expect(january.dateName).toBe('Btw-dag: 1 jan 2027 t/m 31 jan 2027');
        expect(rowsOf(january, 'Omzet per tarief')).toEqual([
            ['Gerechten', 9, 1140, 50, 0, 0, 1090, 1000, 90],
            ['Gerechten', 21, 1210, 0, 0, 0, 1210, 1000, 210],
            ['Totaal', null, 2350, 50, 0, 0, 2300, 2000, 300],
        ]);
        expect(figuresOf(january, 'Bedrijf')).toEqual({
            Naam: 'Voorbeeldwinkel',
            KvK: '00000000',
            'Btw-nummer': 'NL000000000B00',
        });
        expect(textOf(january, 'Controle')).toBe(
            'Klopt: 1 bestelling en 0 terugbetalingen.',
        );
    });

    it('keeps a month the same after a refund in the next', async () => {
        const [before, after] = await Promise.all([
            report([PAID]),
            report([REFUNDED]),
        ]);
        expect(rowsOf(after, TOTAL)).toEqual(rowsOf(before, TOTAL));
        const february = await report([REFUNDED], FEBRUARY);
        expect(rowsOf(february, 'Terugbetaald')[0]).toEqual([
            'Gerechten',
            9,
            -1090,
            0,
            0,
            0,
            -1090,
            -1000,
            -90,
        ]);
        expect(rowsOf(february, 'Correcties na afloop')).toEqual([
            [1, '2027-02-03', 'Terugbetaling', 9, -1090, -90],
        ]);
        expect(textOf(february, 'Controle')).toContain(
            '0 bestellingen en 1 terugbetaling.',
        );
    });

    it('shows sale and refund of a cancelled order, together zero', async () => {
        const cancelled = await report([
            {
                ...PAID,
                state: OrderState.Cancelled,
                refunds: [{ cents: 2300 }],
                rows: [
                    ...(PAID.rows ?? []),
                    { kind: Refund, cents: -1090, vatCents: -90, source: 'r' },
                    {
                        kind: Refund,
                        cents: -1210,
                        source: 'r',
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            },
        ]);
        expect(rowsOf(cancelled, 'Omzet per tarief').at(-1)?.[6]).toBe(2300);
        expect(rowsOf(cancelled, 'Terugbetaald').at(-1)?.[6]).toBe(-2300);
        expect(rowsOf(cancelled, TOTAL).at(-1)).toEqual([
            'Totaal',
            null,
            ...[50, 50, 0, 0, 0, 0, 0],
        ]);
        expect(textOf(cancelled, 'Controle')).toContain(
            '1 bestelling en 1 terugbetaling.',
        );
    });

    it('has a row for the old and the new rate', async () => {
        const orders = [
            { rate: 900, taxDay: '2027-02-28', vatCents: 90 },
            { rate: 1000, taxDay: '2027-03-01', vatCents: 99 },
        ].map(({ rate, taxDay, vatCents }, place) => ({
            number: place + 1,
            dishes: [{ name: 'Pizza', pieces: 1, cents: 1090, vatCents }],
            online: [{ cents: 1090 }],
            rows: [low(1090, vatCents, { bookedOn: taxDay, vatRate: rate })],
        }));
        const quarter = await report(orders, QUARTER);
        expect(rowsOf(quarter, TOTAL).map((row) => [row[1], row[8]])).toEqual([
            [9, 90],
            [10, 99],
            [null, 189],
        ]);
    });

    it('has a quarter equal to its three months', async () => {
        const orders = [REFUNDED];
        const totals = await Promise.all(
            [JANUARY, FEBRUARY, MARCH].map(
                async (month) =>
                    rowsOf(await report(orders, month), TOTAL).at(-1) ?? [],
            ),
        );
        const quarter = rowsOf(await report(orders, QUARTER), TOTAL).at(-1);
        expect(quarter?.slice(2)).toEqual(
            [2, 3, 4, 5, 6, 7, 8].map((column) =>
                totals.reduce((sum, row) => sum + Number(row[column]), 0),
            ),
        );
    });

    it('counts an order that became cheaper once', async () => {
        const cheaper = await report([
            {
                number: 1,
                dishes: [
                    { name: 'Pizza', pieces: 1, cents: 1090, vatCents: 90 },
                ],
                online: [{ cents: 2300 }],
                refunds: [{ cents: 1210, purpose: RefundPurpose.Difference }],
                rows: [
                    ...(PAID.rows ?? []),
                    {
                        kind: Change,
                        cents: -1210,
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            },
        ]);
        expect(rowsOf(cheaper, 'Omzet per tarief').at(-1)?.[6]).toBe(1090);
        expect(textOf(cheaper, 'Controle')).toBe(
            'Klopt: 1 bestelling en 1 terugbetaling.',
        );
        expect(figuresOf(cheaper, 'Bestellingen')).toMatchObject({
            'Waarvan na een goedkopere bestelling': 1,
        });
    });

    it('counts a difference whose order was sold in another month', async () => {
        const february = await report(
            [
                {
                    number: 1,
                    dishes: [
                        { name: 'Pizza', pieces: 1, cents: 1090, vatCents: 90 },
                    ],
                    online: [{ cents: 2300 }],
                    refunds: [
                        {
                            cents: 1210,
                            acceptedAt: '2027-02-01T10:00:00.000Z',
                            purpose: RefundPurpose.Difference,
                        },
                    ],
                    rows: [
                        ...(PAID.rows ?? []),
                        {
                            kind: Change,
                            cents: -1210,
                            vatCents: -210,
                            vatRate: 2100,
                        },
                    ],
                },
            ],
            FEBRUARY,
        );
        expect(textOf(february, 'Controle')).toBe(
            'Klopt: 0 bestellingen en 1 terugbetaling.',
        );
    });

    it('is all zeros without orders', async () => {
        const empty = await report([]);
        expect(rowsOf(empty, TOTAL)).toEqual([
            ['Totaal', null, 0, 0, 0, 0, 0, 0, 0],
        ]);
        expect(titlesOf(empty)).not.toContain('Verschillen');
        for (const named of NAMES_WHAT_COUNTS) {
            expect(empty.contents).toMatch(named);
        }
    });
});

describe('the ways of paying of the tax report', () => {
    it('add up to the total', async () => {
        const one = (number: number, cents: number): PretendOrder => ({
            number,
            dishes: [{ name: 'Pizza', pieces: 1, cents }],
            rows: [low(cents, 0)],
        });
        const ways = await report([
            { ...one(1, 1000), online: [{ cents: 1000 }] },
            { ...one(2, 500), way: WayToPay.Cash },
            {
                ...one(3, 1234),
                online: [{ cents: 1000 }],
                cash: [{ cents: 234 }],
            },
        ]);
        expect(rowsOf(ways, 'Per betaalmethode')).toEqual([
            ['iDEAL', 2000],
            ['Creditcard', 0],
            ['Andere betaalmethode', 0],
            ['Betalen bij afhalen', 234],
            ['Nog open', 500],
            ['Totaal', 2734],
        ]);
    });
});

describe('the check of the tax report', () => {
    async function checked(order: PretendOrder, period = JANUARY) {
        const { differences, view } = await readTax(
            shopOf([order]),
            period,
            NOW,
        );
        return { differences, view };
    }

    function withRows(rows: readonly PretendRow[]): PretendOrder {
        return { ...PAID, rows };
    }

    const [pizza, wine] = PAID.rows ?? [];

    it.each([
        ['is wrong', [{ ...low(1080, 90) }, wine], 1090 + 1210 - 10],
        ['was written twice', [pizza, pizza, wine], 2300 + 1090],
        ['was left out', [wine], 1210],
    ])('shows the order when a row %s', async (_fault, rows, found) => {
        const { differences, view } = await checked(
            withRows(rows.filter((row) => row !== undefined)),
        );
        expect(differences).toContainEqual({
            expectedCents: 2300,
            foundCents: found,
            orderId: idOf(1),
            what: CheckedAmount.Cost,
        });
        expect(rowsOf(view, 'Verschillen')[0]).toEqual([
            1,
            CheckedAmount.Cost,
            2300,
            found,
            found - 2300,
        ]);
        expect(titlesOf(view)).toContain('Omzet per tarief');
        expect(textOf(view, 'Controle')).toContain('kloppen niet');
    });

    it('finds VAT that differs while the amount is right', async () => {
        const { differences } = await checked(
            withRows([
                low(1090, 89),
                {
                    ...low(1210, 210),
                    vatRate: 2100,
                },
            ]),
        );
        expect(differences.map(({ what }) => what)).toEqual([
            CheckedAmount.CostVat,
        ]);
    });

    it('finds a refund without its row', async () => {
        const { differences } = await checked({
            ...REFUNDED,
            rows: PAID.rows ?? [],
        });
        expect(differences.map(({ what }) => what)).toContain(
            CheckedAmount.Refunded,
        );
    });

    it('finds a database that adds up to something else', async () => {
        const shop = shopOf([PAID], (sums) =>
            sums.map((sum) => ({ ...sum, vat_cents: sum.vat_cents + 1 })),
        );
        const { differences } = await readTax(shop, JANUARY, NOW);
        expect(differences).toEqual([
            {
                expectedCents: 301,
                foundCents: 300,
                orderId: idOf(1),
                what: CheckedAmount.Added,
            },
        ]);
    });

    it.each<[string, PretendOrder]>([
        [
            'an unpaid order that nobody picked up',
            {
                ...PAID,
                online: [],
                state: OrderState.NotPickedUp,
                way: WayToPay.Cash,
                rows: [
                    ...(PAID.rows ?? []),
                    { kind: Reversed, cents: -1090, vatCents: -90 },
                    {
                        kind: Reversed,
                        cents: -1210,
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            },
        ],
        [
            'a paid order that nobody picked up',
            { ...PAID, state: OrderState.NotPickedUp },
        ],
        [
            'an order nobody picked up, with a difference on its way',
            {
                ...PAID,
                state: OrderState.NotPickedUp,
                refunds: [
                    {
                        cents: 1210,
                        purpose: RefundPurpose.Difference,
                        state: RefundState.Requested,
                    },
                ],
                rows: [
                    ...(PAID.rows ?? []),
                    {
                        kind: Change,
                        cents: -1210,
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            },
        ],
        [
            'an amount that the bank took back',
            {
                ...PAID,
                chargebacks: [{ cents: 2300 }],
                rows: [
                    ...(PAID.rows ?? []),
                    { kind: Chargeback, cents: -1090, vatCents: -90 },
                    {
                        kind: Chargeback,
                        cents: -1210,
                        vatCents: -210,
                        vatRate: 2100,
                    },
                ],
            },
        ],
        [
            'a refund that Mollie did not accept yet',
            {
                ...REFUNDED,
                rows: PAID.rows ?? [],
                refunds: [
                    {
                        cents: 1090,
                        state: RefundState.Waiting,
                        lines: [
                            {
                                lineId: 'line_1_0',
                                part: AmountPart.Goods,
                                vatRate: 900,
                                pieces: 1,
                                grossCents: 1090,
                                packageCents: 0,
                                couponCents: 0,
                                pointsCents: 0,
                                netCents: 1090,
                                baseCents: 1000,
                                vatCents: 90,
                                coupons: [],
                            },
                        ],
                    },
                ],
            },
        ],
    ])('is right about %s', async (_order, order) => {
        await expect(checked(order)).resolves.toMatchObject({
            differences: [],
        });
    });
});
