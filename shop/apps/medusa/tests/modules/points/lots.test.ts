import { PointsExpiry, PointsKind } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    balanceOf,
    expiryOfNewPoints,
    type LotEntry,
    Lots,
    nextExpiryOf,
    pointsExpiringBy,
} from '../../../src/modules/points/lots.ts';

const ROLLING = {
    enabled: true,
    expiry: PointsExpiry.Rolling,
    expiryDays: 365,
};
const INACTIVITY = { ...ROLLING, expiry: PointsExpiry.Inactivity };
const NEVER = { ...ROLLING, expiry: PointsExpiry.Never };

function day(number: number): Date {
    return new Date(Date.UTC(2027, 0, number));
}

const FIRST_END = day(100);
const SECOND_END = day(200);
const AFTER_ALL = day(300);

function history(
    ...entries: (readonly [
        kind: PointsKind,
        points: number,
        orderId?: string | null,
        expiresAt?: Date | null,
    ])[]
): LotEntry[] {
    return entries.map(
        ([kind, points, orderId = null, expiresAt = null], index) => ({
            id: `entry_${String(index).padStart(3, '0')}`,
            kind,
            points,
            order_id: orderId,
            expires_at: expiresAt,
            created_at: day(index + 1),
        }),
    );
}

const TWO_LOTS = [
    [PointsKind.Earned, 100, 'order_1', FIRST_END],
    [PointsKind.Earned, 50, 'order_2', SECOND_END],
] as const;

describe('Lots', () => {
    it('spends the oldest points first', () => {
        const lots = new Lots(
            history(...TWO_LOTS, [PointsKind.Redeemed, -120, 'order_3']),
        );
        expect(lots.dueBy(FIRST_END)).toBe(0);
        expect(lots.next()).toEqual({ at: SECOND_END, points: 30 });
    });

    it('does not depend on the order in which the rows come', () => {
        const entries = history(...TWO_LOTS, [PointsKind.Redeemed, -120]);
        expect(new Lots(entries.toReversed()).next()).toEqual({
            at: SECOND_END,
            points: 30,
        });
    });

    it('gives points back to the lots they came from', () => {
        const lots = new Lots(
            history(
                ...TWO_LOTS,
                [PointsKind.Redeemed, -120, 'order_3'],
                [PointsKind.Restored, 40, 'order_3'],
            ),
        );
        expect(lots.dueBy(FIRST_END)).toBe(20);
        expect(lots.dueBy(SECOND_END)).toBe(70);
    });

    it('takes a refund off the points of that order first', () => {
        const lots = new Lots(
            history(...TWO_LOTS, [PointsKind.Reversed, -60, 'order_2']),
        );
        expect(lots.dueBy(FIRST_END)).toBe(90);
        expect(lots.dueBy(SECOND_END)).toBe(90);
    });

    it('settles a debt with later points', () => {
        const lots = new Lots(
            history(
                [PointsKind.Redeemed, -20, 'order_1'],
                [PointsKind.Earned, 30, 'order_2', FIRST_END],
            ),
        );
        expect(lots.dueBy(FIRST_END)).toBe(10);
    });

    it('settles a debt with points that come back', () => {
        const entries = history(
            [PointsKind.Earned, 10, 'order_1', FIRST_END],
            [PointsKind.Redeemed, -30, 'order_2'],
            [PointsKind.Restored, 30, 'order_2'],
        );
        expect(balanceOf(entries)).toBe(10);
        expect(new Lots(entries).dueBy(FIRST_END)).toBe(10);
    });

    it('expires what is due, and the rest after another rule', () => {
        const lots = new Lots([
            ...history(...TWO_LOTS),
            ...history([PointsKind.Expired, -120]).map((entry) => ({
                ...entry,
                id: 'entry_later',
                created_at: FIRST_END,
            })),
        ]);
        expect(lots.dueBy(AFTER_ALL)).toBe(30);
    });

    it('still works when the orders are gone after seven years', () => {
        const entries = history(
            [PointsKind.Earned, 100, null, FIRST_END],
            [PointsKind.Redeemed, -40],
            [PointsKind.Redeemed, -30],
            [PointsKind.Restored, 40],
            [PointsKind.Reversed, -10],
        );
        expect(new Lots(entries).dueBy(FIRST_END)).toBe(balanceOf(entries));
    });

    it('always holds the balance', () => {
        const entries = history(
            ...TWO_LOTS,
            [PointsKind.Redeemed, -120, 'order_3'],
            [PointsKind.Restored, 70, 'order_3'],
            [PointsKind.Reversed, -100, 'order_1'],
            [PointsKind.Manual, 25, null, SECOND_END],
            [PointsKind.Manual, -10],
        );
        for (let count = 1; count <= entries.length; count += 1) {
            const known = entries.slice(0, count);
            expect(new Lots(known).dueBy(AFTER_ALL)).toBe(
                Math.max(0, balanceOf(known)),
            );
        }
    });

    it.each([
        [PointsKind.Earned, -5],
        [PointsKind.Restored, -5],
        [PointsKind.Redeemed, 5],
        [PointsKind.Reversed, 5],
        [PointsKind.Expired, 5],
    ])('refuses a row %s of %i', (kind, points) => {
        expect(() => new Lots(history([kind, points]))).toThrow('wrong sign');
    });
});

describe('expiry', () => {
    it('gives new points an end only when they age', () => {
        expect(expiryOfNewPoints(day(1), ROLLING)).toEqual(day(366));
        expect(expiryOfNewPoints(day(1), INACTIVITY)).toBeNull();
        expect(expiryOfNewPoints(day(1), NEVER)).toBeNull();
    });

    it('lets the whole balance go after a time without a change', () => {
        const entries = history(...TWO_LOTS);
        expect(nextExpiryOf(entries, INACTIVITY)).toEqual({
            at: day(367),
            points: 150,
        });
        expect(pointsExpiringBy(entries, day(366), INACTIVITY)).toBe(0);
        expect(pointsExpiringBy(entries, day(367), INACTIVITY)).toBe(150);
    });

    it('lets only points that are due go', () => {
        const entries = history(...TWO_LOTS);
        expect(pointsExpiringBy(entries, day(99), ROLLING)).toBe(0);
        expect(pointsExpiringBy(entries, FIRST_END, ROLLING)).toBe(100);
    });

    it.each([NEVER, { ...ROLLING, enabled: false }])(
        'lets nothing go with %j',
        (rule) => {
            const entries = history(...TWO_LOTS);
            expect(nextExpiryOf(entries, rule)).toBeNull();
            expect(pointsExpiringBy(entries, AFTER_ALL, rule)).toBe(0);
        },
    );

    it('lets a balance below zero alone', () => {
        const entries = history([PointsKind.Redeemed, -20]);
        expect(nextExpiryOf(entries, INACTIVITY)).toBeNull();
    });
});
