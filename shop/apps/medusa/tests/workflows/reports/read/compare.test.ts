import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import {
    comparisonBlock,
    earlierPeriods,
} from '../../../../src/workflows/reports/read/compare.ts';
import {
    PeriodChoice,
    type PeriodQuestion,
} from '../../../../src/workflows/reports/read/period.ts';
import { readStaffFigures } from '../../../../src/workflows/reports/read/staff-figures.ts';
import { cents, count } from '../../../../src/workflows/reports/read/view.ts';
import { rowsOf, titlesOf } from './blocks.ts';
import {
    type PretendOrder,
    pretendShop,
    saleOf,
    tablesOf,
} from './pretend-shop.ts';

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings: vi.fn(),
}));

const NOW = new Date('2027-01-09T13:30:20.000Z');
const SAME_TIME = 'Geboekt tegen 14:30, vergeleken met hetzelfde tijdstip';

function order(
    number: number,
    day: string,
    placedAt: string,
    value = 1000,
): PretendOrder {
    return {
        number,
        bookings: [{ day }],
        placedAt,
        rows: [saleOf(value)],
        state: OrderState.PickedUp,
    };
}

function report(orders: readonly PretendOrder[], question: PeriodQuestion) {
    return readStaffFigures(pretendShop(tablesOf(orders)), question, {
        now: NOW,
    });
}

describe('the figures of today', () => {
    const TODAY = order(1, '2027-01-09', '2027-01-09T10:00:00.000Z', 1500);

    it('are compared at the same time of the day', async () => {
        const today = await report(
            [
                TODAY,
                order(2, '2027-01-08', '2027-01-08T13:30:59.000Z'),
                order(3, '2027-01-08', '2027-01-08T13:31:00.000Z'),
                order(4, '2027-01-02', '2027-01-01T20:00:00.000Z', 2000),
            ],
            { choice: PeriodChoice.Today },
        );
        expect(rowsOf(today, SAME_TIME)).toEqual([
            ['Gisteren', 1, 0, 1000, 50],
            ['Vorige zaterdag', 1, 0, 2000, -25],
            ['Vorig jaar, zaterdag 10 jan 2026', 0, 1, 0, null],
        ]);
    });

    it('can be read without a comparison', async () => {
        const today = await readStaffFigures(
            pretendShop(tablesOf([TODAY])),
            { choice: PeriodChoice.Today },
            { compared: false, now: NOW },
        );
        expect(titlesOf(today)).not.toContain(SAME_TIME);
    });
});

describe('a longer period', () => {
    it('is compared with the days before and last year', async () => {
        const week = await report(
            [
                order(1, '2027-01-03', '2027-01-03T10:00:00.000Z'),
                order(2, '2027-01-02', '2027-01-02T20:00:00.000Z', 500),
                order(3, '2026-01-04', '2026-01-04T10:00:00.000Z', 4000),
            ],
            { choice: PeriodChoice.Days7 },
        );
        expect(rowsOf(week, 'Vergelijking')).toEqual([
            ['De 7 dagen ervoor', 1, 0, 500, 100],
            ['Dezelfde periode vorig jaar', 1, 0, 4000, -75],
        ]);
    });

    it.each([
        [PeriodChoice.Days30, '2026-12-11', '2027-01-09', 'De 30 dagen ervoor'],
        [PeriodChoice.Own, '2027-01-05', '2027-01-05', 'De dag ervoor'],
        [PeriodChoice.Own, '2027-01-05', '2027-01-06', 'De 2 dagen ervoor'],
    ])('%s from %s to %s names the days', (choice, from, to, label) => {
        const [before] = earlierPeriods(choice, { from, to }, NOW);
        expect(before?.label).toBe(label);
        expect(before?.placedBefore).toBeNull();
    });

    it('has no comparison for the total', async () => {
        const total = await report(
            [order(1, '2027-01-03', '2027-01-03T10:00:00.000Z')],
            { choice: PeriodChoice.Total },
        );
        expect(earlierPeriods(PeriodChoice.Total, null, NOW)).toEqual([]);
        expect(titlesOf(total)).not.toContain('Vergelijking');
    });
});

describe('a line of the comparison', () => {
    it('has no percentage when there was nothing earlier', () => {
        const block = comparisonBlock(
            'Vergelijking',
            { orders: 2, valueCents: 1234 },
            [{ label: 'Gisteren', sold: { orders: 0, valueCents: 0 } }],
        );
        expect(block).toMatchObject({
            rows: [
                [
                    { value: 'Gisteren' },
                    count(0),
                    count(2),
                    cents(0),
                    null,
                ],
            ],
        });
    });
});
