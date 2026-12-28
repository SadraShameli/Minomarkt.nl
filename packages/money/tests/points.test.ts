import type { PointsForSite } from '@minomarkt/shared/shapes/site-settings';
import { describe, expect, it } from 'vitest';

import {
    discountOnOrder,
    pointsAfterRefund,
    pointsDiscount,
    pointsEarned,
    type PointsRules,
    pointsSpent,
    readPointsRules,
} from '../src/points.ts';
import { RULES } from './examples.ts';

const settings: PointsForSite = {
    enabled: true,
    earnRate: 1,
    rounding: 'floor',
    pointValueHundredths: 500,
    minimumPoints: 50,
    maximumKind: 'none',
    maximumValue: 0,
    expiry: 'never',
    expiryDays: 365,
    reverseOnCancel: true,
};

describe('readPointsRules', () => {
    it('reads the start values', () => {
        expect(readPointsRules(settings)).toEqual(RULES);
    });

    it('reads a rate and a percentage with decimals', () => {
        const rules = readPointsRules({
            ...settings,
            earnRate: 1.5,
            maximumKind: 'percent',
            maximumValue: 12.5,
        });
        expect(rules.earnRateTenths).toBe(15);
        expect(rules.maximum).toEqual({
            kind: 'percent',
            percentHundredths: 1250,
        });
    });

    it('reads a fixed maximum in cents', () => {
        expect(
            readPointsRules({
                ...settings,
                maximumKind: 'fixed',
                maximumValue: 500,
            }).maximum,
        ).toEqual({ kind: 'fixed', amountCents: 500 });
    });

    it('gives and takes nothing when the programme is off', () => {
        const rules = readPointsRules({ ...settings, enabled: false });
        expect(pointsEarned(2000, rules)).toBe(0);
        expect(pointsDiscount(100, 2000, rules)).toBe(0);
    });
});

describe('pointsEarned', () => {
    it.each<[number, Partial<PointsRules>, number]>([
        [1245, {}, 12],
        [2075, { rounding: 'round' }, 21],
        [1250, { rounding: 'round' }, 13],
        [1100, { earnRateTenths: 15 }, 16],
        [-10, {}, 0],
    ])('earns on %i cents', (cents, changes, points) => {
        expect(pointsEarned(cents, { ...RULES, ...changes })).toBe(points);
    });
});

describe('pointsDiscount', () => {
    const percent = {
        maximum: { kind: 'percent', percentHundredths: 2000 },
    } as const;
    const fixed = { maximum: { kind: 'fixed', amountCents: 500 } } as const;

    it.each<[number, number, Partial<PointsRules>, number]>([
        [50, 1650, {}, 250],
        [49, 1650, {}, 0],
        [200, 2200, percent, 440],
        [200, 2200, fixed, 500],
        [100, 2220, percent, 444],
        [55, 9999, { valueHundredths: 130 }, 71],
    ])('gives for %i points on %i cents', (points, goods, changes, cents) => {
        const rules = { ...RULES, ...changes };
        expect(pointsDiscount(points, goods, rules)).toBe(cents);
    });

    it.each<[number, number, Partial<PointsRules>, number, number]>([
        [27, 1650, {}, 135, 135],
        [200, 2200, percent, 1000, 1000],
        [200, 2200, fixed, 1000, 1000],
        [89, 2220, percent, 444, 444],
        [89, 4000, percent, 444, 445],
    ])(
        'keeps %i points on an order of %i cents',
        (points, goods, changes, onOrder, cents) => {
            const rules = { ...RULES, ...changes };
            expect(discountOnOrder(points, goods, rules, onOrder)).toBe(cents);
        },
    );
});

describe('pointsSpent', () => {
    it.each([
        [295, 500, 59],
        [550, 500, 110],
        [550, 300, 184],
        [444, 500, 89],
        [0, 0, 0],
    ])('takes for %i cents at %i', (cents, value, points) => {
        expect(pointsSpent(cents, value)).toBe(points);
    });
});

describe('pointsAfterRefund', () => {
    it('follows the refunded part of the total', () => {
        expect(pointsAfterRefund({ earned: 18, spent: 50 }, 1854, 173)).toEqual(
            { earned: 16, spent: 45 },
        );
        expect(pointsAfterRefund({ earned: 8, spent: 0 }, 828, 300)).toEqual({
            earned: 5,
            spent: 0,
        });
        expect(
            pointsAfterRefund({ earned: 18, spent: 50 }, 1854, 1854),
        ).toEqual({ earned: 0, spent: 0 });
    });

    it('takes the refunded part in six places, as the shop of before', () => {
        expect(
            pointsAfterRefund({ earned: 21, spent: 0 }, 2220, 370).earned,
        ).toBe(17);
        expect(
            pointsAfterRefund({ earned: 21, spent: 0 }, 2220, 1110).earned,
        ).toBe(11);
    });

    it('leaves the points of an order without anything to pay', () => {
        const points = { earned: 0, spent: 110 };
        expect(pointsAfterRefund(points, 0, 0)).toEqual(points);
    });
});
