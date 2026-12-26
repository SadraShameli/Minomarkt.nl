import { PointsSettings } from '@minomarkt/shared/settings/points';
import {
    PointsExpiry,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    PointsQuestion,
    readPointsFigures,
} from '../../../../src/workflows/reports/read/points.ts';
import { figuresOf, rowsOf, textOf, titlesOf } from './blocks.ts';
import { pretendShop } from './pretend-shop.ts';

const { captureException, readSettings } = vi.hoisted(() => ({
    captureException: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({ captureException }));
vi.mock('../../../../src/modules/system/settings/read.ts', () => ({
    readSettings,
}));

const NOW = new Date('2027-01-09T13:30:00.000Z');
const EXPIRES = 'Vervalt binnen 30 dagen';

interface Entry {
    readonly customer: string;
    readonly points: number;
    readonly at?: string;
    readonly expires?: string;
    readonly kind?: PointsKind;
    readonly state?: PointsState;
}

function report(entries: readonly Entry[], days = 30) {
    const rows = entries.map((entry, place) => ({
        id: `pointsent_${place}`,
        customer_id: entry.customer,
        order_id: null,
        kind: entry.kind ?? PointsKind.Earned,
        points: entry.points,
        state: entry.state ?? PointsState.Final,
        expires_at: entry.expires ? new Date(entry.expires) : null,
        created_at: new Date(entry.at ?? '2027-01-09T10:00:00.000Z'),
    }));
    const customers = [
        { id: 'anna', first_name: 'Anna', last_name: 'Voorbeeld' },
        { id: 'bram', first_name: 'Bram', last_name: null },
    ];
    return readPointsFigures(
        pretendShop({ PointsEntries: rows }, () => customers),
        { days },
        NOW,
    );
}

beforeEach(() => {
    captureException.mockReset();
    readSettings.mockReset().mockResolvedValue(
        PointsSettings.parse({ expiry: PointsExpiry.Rolling }),
    );
});

describe('the points report', () => {
    it('has balances that add up to the final entries', async () => {
        const entries = [
            { customer: 'anna', points: 100 },
            { customer: 'anna', points: -30, kind: PointsKind.Redeemed },
            { customer: 'bram', points: 20 },
            { customer: 'gone', points: -5, kind: PointsKind.Reversed },
        ];
        const open = figuresOf(
            await report(entries),
            'Punten op klantaccounts',
        );
        expect(open).toEqual({
            'Openstaande punten': 90,
            'Waarde van die punten nu': 450,
            'Klanten met punten': 2,
            'Klanten onder nul': 1,
            'Punten onder nul': -5,
        });
        expect(
            Number(open['Openstaande punten']) +
                Number(open['Punten onder nul']),
        ).toBe(entries.reduce((sum, { points }) => sum + points, 0));
    });

    it('leaves out held and pending points', async () => {
        const points = await report([
            { customer: 'anna', points: 100 },
            {
                customer: 'anna',
                points: -40,
                kind: PointsKind.Redeemed,
                state: PointsState.Held,
            },
            { customer: 'anna', points: 50, state: PointsState.Pending },
            { customer: 'anna', points: 70, state: PointsState.Void },
        ]);
        expect(
            figuresOf(points, 'Punten op klantaccounts'),
        ).toMatchObject({ 'Openstaande punten': 100 });
        expect(rowsOf(points, 'Per soort')).toEqual([['Gespaard', 100, 1]]);
    });

    it('names every kind of the period', async () => {
        const points = await report(
            [
                {
                    customer: 'anna',
                    points: 100,
                    at: '2027-01-02T22:59:59.000Z',
                },
                {
                    customer: 'anna',
                    points: 60,
                    at: '2027-01-02T23:00:00.000Z',
                },
                { customer: 'anna', points: -9, kind: PointsKind.Redeemed },
                { customer: 'anna', points: -8, kind: PointsKind.Reversed },
                { customer: 'anna', points: 7, kind: PointsKind.Restored },
                { customer: 'anna', points: -6, kind: PointsKind.Expired },
                { customer: 'anna', points: 5, kind: PointsKind.Manual },
                { customer: 'anna', points: -4, kind: PointsKind.Manual },
            ],
            7,
        );
        expect(rowsOf(points, 'Per soort')).toEqual([
            ['Gespaard', 60, 1],
            ['Ingewisseld', -9, 1],
            ['Teruggedraaid', -8, 1],
            ['Teruggeboekt', 7, 1],
            ['Vervallen', -6, 1],
            ['Correctie', 1, 2],
        ]);
        expect(points.dateName).toBe(
            'Dag van de puntenboeking: 3 jan 2027 t/m 9 jan 2027',
        );
    });

    it('shows the five customers with the most points', async () => {
        const points = await report([
            { customer: 'bram', points: 60 },
            { customer: 'anna', points: 70 },
            { customer: 'gone', points: 50 },
            ...[40, 30, 20].map((number) => ({
                customer: `other_${number}`,
                points: number,
            })),
        ]);
        expect(rowsOf(points, 'Klanten met de meeste punten')).toEqual([
            ['Anna Voorbeeld', 70],
            ['Bram', 60],
            ['Verwijderde klant', 50],
            ['Verwijderde klant', 40],
            ['Verwijderde klant', 30],
        ]);
    });
});

describe('the points that expire', () => {
    it('are listed per customer for 30 days', async () => {
        const points = await report([
            {
                customer: 'bram',
                points: 20,
                expires: '2027-02-08T22:59:59.000Z',
            },
            {
                customer: 'anna',
                points: 10,
                expires: '2027-01-20T10:00:00.000Z',
            },
            {
                customer: 'gone',
                points: 30,
                expires: '2027-02-08T23:00:00.000Z',
            },
        ]);
        expect(rowsOf(points, EXPIRES)).toEqual([
            ['Anna Voorbeeld', 10, '2027-01-20'],
            ['Bram', 20, '2027-02-08'],
        ]);
    });

    it('say so when points never expire', async () => {
        readSettings.mockResolvedValue(PointsSettings.parse({}));
        expect(
            textOf(await report([{ customer: 'anna', points: 1 }]), EXPIRES),
        ).toBe('Mino Punten vervallen nu niet.');
    });

    it('count a customer whose entries are wrong', async () => {
        const points = await report([
            { customer: 'anna', points: 10 },
            { customer: 'anna', points: -5 },
        ]);
        expect(figuresOf(points, 'Verval onbekend')).toEqual({
            'Klanten om te controleren': 1,
        });
        expect(captureException).toHaveBeenCalledOnce();
    });
});

describe('the question for points', () => {
    it.each([0, 366, 1.5])('refuses %d days', (days) => {
        expect(PointsQuestion.safeParse({ days }).success).toBe(false);
    });

    it('starts at 30 days', () => {
        expect(PointsQuestion.parse({})).toEqual({ days: 30 });
    });

    it('says when saving is off', async () => {
        readSettings.mockResolvedValue(
            PointsSettings.parse({ enabled: false }),
        );
        const points = await report([]);
        expect(titlesOf(points)).toContain('Mino Punten');
        expect(textOf(points, 'Per soort')).toContain('geen punten');
    });
});
