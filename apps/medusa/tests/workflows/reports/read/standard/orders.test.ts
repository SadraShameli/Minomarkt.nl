import {
    barsOf,
    rowsOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/blocks';
import {
    DAY,
    idOf,
    joinTables,
    type PretendOrder,
    pretendShop,
    saleOf,
    type Tables,
    tablesOf,
} from '@minomarkt/medusa/tests/workflows/reports/read/pretend-shop';
import {
    AmountPart,
    AmountRowKind,
    CouponUseState,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { ReportDate } from '~/workflows/reports/read/order-facts';
import type { Period } from '~/workflows/reports/read/period';
import { ordersReport } from '~/workflows/reports/read/standard/orders';
import {
    Comparison,
    StandardPeriod,
    standardPeriodOf,
    StandardQuestion,
    Step,
    stepOf,
    stepText,
} from '~/workflows/reports/read/standard/question';
import { salesReport } from '~/workflows/reports/read/standard/sales';

vi.mock('~/modules/system/settings/read', () => ({
    readSettings: vi.fn(),
}));

const NEXT_DAY = '2027-01-10';
const TWO_DAYS: Period = { from: DAY, to: NEXT_DAY };

const ORDERS: readonly PretendOrder[] = [
    {
        number: 1,
        state: OrderState.PickedUp,
        dishes: [
            { name: 'Pizza', pieces: 2 },
            { name: 'Statiegeld', pieces: 1, part: AmountPart.Deposit },
        ],
        rows: [
            {
                kind: AmountRowKind.Sale,
                cents: 1000,
                vatCents: 83,
                packageCents: 50,
                couponCents: 30,
                pointsCents: 20,
            },
            {
                kind: AmountRowKind.Sale,
                cents: 25,
                part: AmountPart.Deposit,
                vatRate: 0,
            },
            {
                kind: AmountRowKind.Refund,
                cents: -100,
                vatCents: -8,
                bookedOn: NEXT_DAY,
            },
        ],
        online: [{ cents: 1025 }],
    },
    {
        number: 2,
        placedAt: '2027-01-10T09:00:00.000Z',
        way: WayToPay.Cash,
        dishes: [{ name: 'Ayran', pieces: 1 }],
        rows: [
            {
                kind: AmountRowKind.Sale,
                cents: 500,
                vatCents: 41,
                bookedOn: NEXT_DAY,
            },
        ],
    },
];

const CONTACTS = [
    {
        id: idOf(1),
        email: 'anna@example.test',
        customer: null,
        shipping_address: { first_name: 'Anna', last_name: 'Voorbeeld' },
    },
    { id: idOf(2), email: '', customer: null, shipping_address: null },
];

const COUPON = { id: 'promo_1', code: 'WELKOM', created_at: DAY };

function shop(orders: readonly PretendOrder[], more: Tables = {}) {
    return pretendShop(joinTables(tablesOf(orders), more), ({ entity }) =>
        entity === 'order' ? CONTACTS : [COUPON],
    );
}

function question(values: object = {}): StandardQuestion {
    return StandardQuestion.parse({ period: TWO_DAYS, ...values });
}

async function sales(values: object = {}, orders = ORDERS) {
    const asked = question(values);
    return {
        blocks: await salesReport(shop(orders), asked, TWO_DAYS),
    } as Parameters<typeof rowsOf>[0];
}

async function list(values: object = {}, more: Tables = {}) {
    return {
        blocks: await ordersReport(
            shop(ORDERS, more),
            question(values),
            TWO_DAYS,
        ),
    } as Parameters<typeof rowsOf>[0];
}

describe('the sales report', () => {
    it('shows each day with every column and a total', async () => {
        expect(rowsOf(await sales(), 'Omzet')).toEqual([
            [DAY, 1, 1100, 0, 50, 30, 20, 917, 83, 25, 1025],
            [NEXT_DAY, 1, 500, -100, 0, 0, 0, 367, 33, 0, 400],
            ['Totaal', 2, 1600, -100, 50, 30, 20, 1284, 116, 25, 1425],
        ]);
    });

    it('has a total equal to all rows of the days', async () => {
        const rows = ORDERS.flatMap((order) => order.rows ?? []);
        const total = rows.reduce((sum, row) => sum + row.cents, 0);
        const vat = rows.reduce((sum, row) => sum + (row.vatCents ?? 0), 0);
        const last = rowsOf(await sales(), 'Omzet').at(-1);
        expect(last?.at(-1)).toBe(total);
        expect(last?.[8]).toBe(vat);
    });

    it('puts everything on the day of ordering when asked', async () => {
        const report = await sales({ date: ReportDate.OrderDay });
        expect(rowsOf(report, 'Omzet').map((row) => row.at(-1))).toEqual([
            925, 500, 1425,
        ]);
    });

    it('counts an order that moved to another day once', async () => {
        const report = await sales({}, [
            {
                number: 1,
                rows: [
                    saleOf(1234),
                    { kind: AmountRowKind.Reversed, cents: -1234 },
                    saleOf(1234),
                ],
            },
        ]);
        expect(rowsOf(report, 'Omzet')[0]?.slice(1, 4)).toEqual([1, 1234, 0]);
    });

    it('takes back what was never paid', async () => {
        const report = await sales({}, [
            {
                number: 1,
                state: OrderState.Cancelled,
                rows: [
                    saleOf(1234),
                    { kind: AmountRowKind.Reversed, cents: -1234 },
                ],
            },
        ]);
        const [row] = rowsOf(report, 'Omzet');
        expect(row?.slice(1, 4)).toEqual([1, 1234, -1234]);
        expect(row?.at(-1)).toBe(0);
    });

    it('is compared and sorted when asked', async () => {
        const report = await sales({
            compare: Comparison.Before,
            sort: { column: 10, descending: false },
        });
        expect(
            rowsOf(report, 'Vergelijking').map((row) => [row[0], row[10]]),
        ).toEqual([
            ['Deze periode', 1425],
            ['De periode ervoor', 0],
        ]);
        expect(rowsOf(report, 'Omzet').map(([day]) => day)).toEqual([
            NEXT_DAY,
            DAY,
            'Totaal',
        ]);
    });

    it('draws the days', async () => {
        expect(barsOf(await sales(), 'Verloop')).toEqual([
            ['9 jan 2027', 1025],
            ['10 jan 2027', 400],
        ]);
    });
});

describe('the orders report', () => {
    it('has a row per order with its columns', async () => {
        const report = await list(
            {},
            {
                CouponUses: [
                    {
                        order_id: idOf(1),
                        promotion_id: 'promo_1',
                        state: CouponUseState.Used,
                    },
                ],
            },
        );
        expect(rowsOf(report, 'Bestellingen')).toEqual([
            [
                DAY,
                1,
                'Opgehaald',
                'Anna Voorbeeld',
                'Nieuw',
                '2 × Pizza',
                2,
                'WELKOM',
                825,
                'Direct',
                'iDEAL',
            ],
            [
                NEXT_DAY,
                2,
                'Ontvangen',
                'Verwijderde klant',
                'Nieuw',
                '1 × Ayran',
                1,
                '',
                459,
                'Direct',
                'Betalen bij afhalen',
            ],
            ['Totaal', 2, null, null, null, null, 3, null, 1284, null, null],
        ]);
    });

    it('knows a guest who came back by phone', async () => {
        const phone = { phone_key: 'same' };
        const orders = ORDERS.map((order) => ({ ...order, record: phone }));
        const blocks = await ordersReport(shop(orders), question(), TWO_DAYS);
        const rows = rowsOf(
            { blocks } as Parameters<typeof rowsOf>[0],
            'Bestellingen',
        );
        expect(rows.map((row) => row[4])).toEqual([
            'Nieuw',
            'Terugkerend',
            null,
        ]);
    });
});

describe('the period of a standard report', () => {
    const NOW = new Date('2027-05-12T10:00:00.000Z');

    it.each([
        [StandardPeriod.Today, '2027-05-12', '2027-05-12'],
        [StandardPeriod.Yesterday, '2027-05-11', '2027-05-11'],
        [StandardPeriod.ThisWeek, '2027-05-10', '2027-05-12'],
        [StandardPeriod.LastWeek, '2027-05-03', '2027-05-09'],
        [StandardPeriod.ThisMonth, '2027-05-01', '2027-05-12'],
        [StandardPeriod.LastMonth, '2027-04-01', '2027-04-30'],
        [StandardPeriod.ThisQuarter, '2027-04-01', '2027-05-12'],
        [StandardPeriod.LastQuarter, '2027-01-01', '2027-03-31'],
        [StandardPeriod.ThisYear, '2027-01-01', '2027-05-12'],
        [StandardPeriod.LastYear, '2026-01-01', '2026-12-31'],
    ])('%s runs from %s to %s', (asked, from, to) => {
        expect(standardPeriodOf(asked, NOW)).toEqual({ from, to });
    });

    it.each<[string, [StandardPeriod, string, string][]]>([
        [
            '2026-12-31T22:59:59.000Z',
            [
                [StandardPeriod.Today, '2026-12-31', '2026-12-31'],
                [StandardPeriod.Yesterday, '2026-12-30', '2026-12-30'],
                [StandardPeriod.ThisWeek, '2026-12-28', '2026-12-31'],
                [StandardPeriod.LastWeek, '2026-12-21', '2026-12-27'],
                [StandardPeriod.ThisMonth, '2026-12-01', '2026-12-31'],
                [StandardPeriod.LastMonth, '2026-11-01', '2026-11-30'],
                [StandardPeriod.ThisQuarter, '2026-10-01', '2026-12-31'],
                [StandardPeriod.LastQuarter, '2026-07-01', '2026-09-30'],
                [StandardPeriod.ThisYear, '2026-01-01', '2026-12-31'],
                [StandardPeriod.LastYear, '2025-01-01', '2025-12-31'],
            ],
        ],
        [
            '2026-12-31T23:00:00.000Z',
            [
                [StandardPeriod.Today, '2027-01-01', '2027-01-01'],
                [StandardPeriod.Yesterday, '2026-12-31', '2026-12-31'],
                [StandardPeriod.ThisWeek, '2026-12-28', '2027-01-01'],
                [StandardPeriod.LastWeek, '2026-12-21', '2026-12-27'],
                [StandardPeriod.ThisMonth, '2027-01-01', '2027-01-01'],
                [StandardPeriod.LastMonth, '2026-12-01', '2026-12-31'],
                [StandardPeriod.ThisQuarter, '2027-01-01', '2027-01-01'],
                [StandardPeriod.LastQuarter, '2026-10-01', '2026-12-31'],
                [StandardPeriod.ThisYear, '2027-01-01', '2027-01-01'],
                [StandardPeriod.LastYear, '2026-01-01', '2026-12-31'],
            ],
        ],
        [
            '2027-03-31T21:59:59.000Z',
            [
                [StandardPeriod.LastWeek, '2027-03-22', '2027-03-28'],
                [StandardPeriod.LastMonth, '2027-02-01', '2027-02-28'],
                [StandardPeriod.ThisQuarter, '2027-01-01', '2027-03-31'],
                [StandardPeriod.LastQuarter, '2026-10-01', '2026-12-31'],
            ],
        ],
        [
            '2027-03-31T22:00:00.000Z',
            [
                [StandardPeriod.LastMonth, '2027-03-01', '2027-03-31'],
                [StandardPeriod.ThisQuarter, '2027-04-01', '2027-04-01'],
                [StandardPeriod.LastQuarter, '2027-01-01', '2027-03-31'],
            ],
        ],
        [
            '2027-10-31T23:00:00.000Z',
            [
                [StandardPeriod.LastWeek, '2027-10-25', '2027-10-31'],
                [StandardPeriod.LastMonth, '2027-10-01', '2027-10-31'],
                [StandardPeriod.ThisQuarter, '2027-10-01', '2027-11-01'],
                [StandardPeriod.LastQuarter, '2027-07-01', '2027-09-30'],
            ],
        ],
    ])('at %s follows the Dutch day', (now, periods) => {
        expect(
            periods.map(([asked]) => {
                const { from, to } = standardPeriodOf(asked, new Date(now));
                return [asked, from, to];
            }),
        ).toEqual(periods);
    });

    it('is the own period that was asked', () => {
        const own = { from: '2026-11-30', to: '2027-02-01' };
        expect(standardPeriodOf(own, NOW)).toEqual(own);
    });

    it.each([
        ['2027-01-03', 'Week van 28 dec 2026'],
        ['2027-03-28', 'Week van 22 mrt 2027'],
        ['2027-11-01', 'Week van 1 nov 2027'],
    ])('puts %s in the %s', (day, label) => {
        expect(stepText(Step.Week, { at: NOW, day })).toBe(label);
    });

    it.each([
        ['2027-01-09', Step.Hour, '14:00'],
        ['2027-01-31', Step.Day, '9 jan 2027'],
        ['2027-02-28', Step.Week, 'Week van 4 jan 2027'],
        ['2028-01-09', Step.Month, 'jan 2027'],
        ['2030-01-09', Step.Quarter, 'Kwartaal 1 2027'],
        ['2036-01-09', Step.Year, '2027'],
    ])('until %s goes per %s', (to, step, label) => {
        expect(stepOf({ from: DAY, to })).toBe(step);
        expect(
            stepText(step, {
                at: new Date('2027-01-09T13:30:00.000Z'),
                day: DAY,
            }),
        ).toBe(label);
    });
});
