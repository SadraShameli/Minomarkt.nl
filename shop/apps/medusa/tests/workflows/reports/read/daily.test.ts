import { HoursSettings } from '@minomarkt/shared/settings/hours';
import {
    AmountRowKind,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readEveningReport } from '../../../../src/workflows/reports/read/evening.ts';
import { readMorningReport } from '../../../../src/workflows/reports/read/morning.ts';
import { barsOf, figuresOf, rowsOf, textOf, titlesOf } from './blocks.ts';
import {
    DAY,
    joinTables,
    type PretendOrder,
    pretendShop,
    saleOf,
    type Tables,
    tablesOf,
} from './pretend-shop.ts';

const { readAvailability, readSettings } = vi.hoisted(() => ({
    readAvailability: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings,
}));
vi.mock(
    '../../../../src/workflows/catalogue/read/read-availability.ts',
    () => ({ readAvailability }),
);

const MORNING = new Date('2027-01-09T08:00:00.000Z');
const EVENING = new Date('2027-01-09T20:00:00.000Z');
const OPEN = { day: DAY, closed: false, opens: '12:00', closes: '21:00' };
const SAME_TIME = 'Geboekt tegen 09:00, vergeleken met hetzelfde tijdstip';

const pickupAt = (starts: string, ends: string) => [{ day: DAY, starts, ends }];

function shopWith(
    orders: readonly PretendOrder[],
    pickupDay: object = OPEN,
) {
    const days: Tables = { PickupDays: [{ ...pickupDay }] };
    return pretendShop(joinTables(tablesOf(orders), days));
}

beforeEach(() => {
    readSettings.mockReset().mockResolvedValue(HoursSettings.parse({}));
    readAvailability.mockReset().mockResolvedValue({ off: [] });
});

describe('the morning report', () => {
    const EARLY = '2027-01-08T19:00:00.000Z';

    it('has every row on a normal day', async () => {
        const report = await readMorningReport(
            shopWith([
                {
                    number: 12,
                    placedAt: EARLY,
                    rows: [saleOf(1234)],
                    bookings: pickupAt('17:00', '17:15'),
                    notes: [{ fromCustomer: true }],
                },
            ]),
            MORNING,
        );
        expect(report.title).toBe('Goedemorgen · 9 jan 2027');
        expect(report.dateName).toBe('Afhaaldag: 9 jan 2027');
        expect(titlesOf(report)).toEqual([
            'Afhalen vandaag',
            'Bestellingen',
            SAME_TIME,
            'Drukste uren',
            'Afhalen in de komende twee uur',
            'Niet te bestellen op de website',
        ]);
        expect(textOf(report, 'Afhalen vandaag')).toBe(
            'Afhalen kan vandaag tussen 12:00 en 21:00.',
        );
        expect(figuresOf(report, 'Bestellingen')).toEqual({
            Bestellingen: 1,
            Bestelwaarde: 1234,
            'Met een opmerking': 1,
        });
        expect(rowsOf(report, SAME_TIME).map(([label]) => label)).toEqual([
            'Gisteren',
            'Vorige zaterdag',
        ]);
        expect(barsOf(report, 'Drukste uren')).toEqual([
            ['17:00 tot 18:00', 1],
        ]);
    });

    it('has every row on a closed day without orders', async () => {
        const report = await readMorningReport(
            shopWith([], { day: DAY, closed: true, reason: 'Verbouwing' }),
            MORNING,
        );
        expect(textOf(report, 'Afhalen vandaag')).toBe(
            'Vandaag is afhalen gesloten: Verbouwing',
        );
        expect(textOf(report, 'Bestellingen')).toBe(
            'Nog geen bestellingen voor vandaag.',
        );
        expect(figuresOf(report, 'Afhalen in de komende twee uur')).toEqual({
            Bestellingen: 0,
        });
        expect(textOf(report, 'Niet te bestellen op de website')).toBe(
            'Alles staat aan.',
        );
    });

    it('names the first three orders of the coming two hours', async () => {
        const at = (number: number, starts: string, state?: OrderState) => ({
            number,
            bookings: pickupAt(starts, '13:00'),
            ...(state ? { state } : {}),
        });
        const report = await readMorningReport(
            shopWith([
                at(5, '10:59'),
                at(4, '09:30'),
                at(3, '09:30'),
                at(2, '09:00'),
                at(6, '11:00'),
                at(7, '08:59'),
                at(8, '09:00', OrderState.PickedUp),
            ]),
            MORNING,
        );
        expect(
            Object.entries(
                figuresOf(report, 'Afhalen in de komende twee uur'),
            ),
        ).toEqual([
            ['Bestellingen', 4],
            ['#2', '09:00 tot 13:00'],
            ['#3', '09:30 tot 13:00'],
            ['#4', '09:30 tot 13:00'],
        ]);
    });

    it('names at most 15 dishes that are off', async () => {
        readAvailability.mockResolvedValue({
            off: Array.from({ length: 17 }, (_, place) => ({
                name: `Gerecht ${place + 1}`,
            })),
        });
        const report = await readMorningReport(shopWith([]), MORNING);
        const off = textOf(report, 'Niet te bestellen op de website');
        expect(off).toContain('Gerecht 15 en 2 meer.');
        expect(off).not.toContain('Gerecht 16');
        expect(off).toContain('Thuisbezorgd');
    });
});

describe('the evening report', () => {
    it('has every row on a normal day', async () => {
        const report = await readEveningReport(
            shopWith([
                {
                    number: 1,
                    state: OrderState.PickedUp,
                    way: WayToPay.Cash,
                    rows: [
                        saleOf(1234),
                        { kind: AmountRowKind.Refund, cents: -234 },
                    ],
                    cash: [{ cents: 1234 }],
                    refunds: [{ cents: 234, ofCash: true }],
                    dishes: ['Ayran', 'Pizza', 'Soep', 'Wrap'].map(
                        (name) => ({ name, pieces: 1 }),
                    ),
                },
                {
                    number: 2,
                    state: OrderState.Ready,
                    way: WayToPay.Cash,
                    rows: [saleOf(1000)],
                },
            ]),
            EVENING,
        );
        expect(report.title).toBe('Dagrapport bestellingen · 9 jan 2027');
        expect(titlesOf(report)).toEqual([
            'Verkoop',
            'Vergelijking',
            'Afhandeling',
            'Drukste uren',
            'Opmerkingen',
            'Afsluiten',
            'Meest bestelde gerechten',
            'Bestelwaarde per betaalmethode',
            'Herkomst',
        ]);
        expect(figuresOf(report, 'Afsluiten')).toEqual({
            'Contant ontvangen, na terugbetalingen': 1000,
            'Nog contant te ontvangen': 1000,
            'Bestellingen die nog open staan': 1,
        });
        expect(rowsOf(report, 'Meest bestelde gerechten')).toHaveLength(3);
    });

    it('is compared with whole days', async () => {
        const report = await readEveningReport(
            shopWith([
                { number: 1, rows: [saleOf(1000)] },
                {
                    number: 2,
                    rows: [saleOf(500)],
                    placedAt: '2027-01-08T21:00:00.000Z',
                    bookings: [{ day: '2027-01-08' }],
                },
            ]),
            EVENING,
        );
        expect(rowsOf(report, 'Vergelijking')).toEqual([
            ['Gisteren', 1, 0, 500, 100],
            ['Vorige zaterdag', 0, 1, 0, null],
        ]);
    });

    it('is one sentence on a day without orders', async () => {
        const report = await readEveningReport(
            shopWith([], { day: DAY, closed: true }),
            EVENING,
        );
        expect(titlesOf(report)).toEqual(['Bestellingen']);
        expect(textOf(report, 'Bestellingen')).toBe(
            'Er waren vandaag geen bestellingen om in dit rapport op te nemen.',
        );
    });
});
