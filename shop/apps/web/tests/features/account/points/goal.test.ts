import { PointsMaximum } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    discountCents,
    isRedeemable,
    pointsGoal,
    worthCents,
} from '~/features/account/points/goal';

import { POINTS } from './points-settings';

describe('the goal of the points', () => {
    it('tells what is missing and what it gives', () => {
        expect(pointsGoal(38, POINTS)).toEqual({
            missing: 12,
            reached: 38,
            rewardCents: 250,
            slices: 7,
            target: 50,
        });
    });

    it.each([
        [-5, 0],
        [0, 0],
        [1, 1],
        [49, 9],
        [50, 10],
        [400, 10],
    ])('shows a balance of %i as %i slices', (balance, slices) => {
        expect(pointsGoal(balance, POINTS).slices).toBe(slices);
    });

    it('stops at a fixed maximum', () => {
        const settings = {
            ...POINTS,
            maximumKind: PointsMaximum.Fixed,
            maximumValue: 200,
        };
        expect(discountCents(100, settings)).toBe(200);
        expect(worthCents(100, settings)).toBe(500);
    });

    it('names no amount when it depends on the order', () => {
        const settings = {
            ...POINTS,
            maximumKind: PointsMaximum.Percent,
            maximumValue: 20,
        };
        expect(discountCents(100, settings)).toBe(0);
        expect(isRedeemable(settings)).toBe(true);
    });

    it.each([
        ['a point is worth nothing', { pointValueHundredths: 0 }],
        ['the programme is off', { enabled: false }],
        [
            'the maximum is nothing',
            { maximumKind: PointsMaximum.Fixed, maximumValue: 0 },
        ],
    ])('has no goal when %s', (_, change) => {
        const settings = { ...POINTS, ...change };
        expect(isRedeemable(settings)).toBe(false);
        expect(pointsGoal(10, settings).target).toBe(0);
    });
});
