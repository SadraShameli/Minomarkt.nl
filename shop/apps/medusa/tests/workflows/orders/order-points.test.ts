import { PointsSettings } from '@minomarkt/shared/settings/points';
import {
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { PointsCause } from '../../../src/modules/points/service.ts';
import {
    type PointsPosition,
    readPosition,
    readTarget,
} from '../../../src/workflows/orders/order-points.ts';

vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlert: vi.fn(),
}));

type Order = Parameters<typeof readTarget>[0];
type Entry = Parameters<typeof readPosition>[0][number];

const SETTINGS = PointsSettings.parse({});

const NOTHING: PointsPosition = {
    earned: 0,
    earnedAtMost: 0,
    pending: 0,
    held: 0,
    spent: 0,
    pointValueHundredths: 500,
};

const EARNED: PointsPosition = { ...NOTHING, earned: 20, earnedAtMost: 20 };

const PAID_ORDER: Order = {
    state: OrderState.Received,
    cause: PointsCause.Received,
    isPaidOnline: true,
    totalCents: 2000,
    refundedCents: 0,
    depositCents: 0,
    pointsDiscountCents: 500,
    settings: SETTINGS,
};

function target(
    changes: Partial<Order> = {},
    position: PointsPosition = NOTHING,
) {
    const { earned, pending, spent } = readTarget(
        { ...PAID_ORDER, ...changes },
        position,
    );
    return { earned, pending, spent };
}

function entry(
    kind: PointsKind,
    points: number,
    changes: Partial<Entry> = {},
): Entry {
    return {
        id: 'entry_invented',
        customer_id: 'cus_invented',
        order_id: 'order_invented',
        kind,
        cause: PointsCause.PickedUp,
        points,
        state: PointsState.Final,
        cart_id: null,
        hold_until: null,
        point_value: null,
        expires_at: null,
        reason: null,
        person: null,
        key: 'key_invented',
        created_at: new Date('2027-01-09T12:00:00Z'),
        updated_at: new Date('2027-01-09T12:00:00Z'),
        deleted_at: null,
        ...changes,
    };
}

describe('readTarget', () => {
    it.each([
        [OrderState.WaitingForPayment, true, 0, 0, 100],
        [OrderState.WaitingForPayment, false, 0, 0, 100],
        [OrderState.Received, true, 0, 20, 100],
        [OrderState.Received, false, 0, 20, 100],
        [OrderState.Preparing, true, 0, 20, 100],
        [OrderState.Ready, true, 0, 20, 100],
        [OrderState.PickedUp, true, 20, 0, 100],
        [OrderState.PickedUp, false, 20, 0, 100],
        [OrderState.NotPickedUp, true, 0, 0, 100],
        [OrderState.NotPickedUp, false, 0, 0, 0],
        [OrderState.PaymentExpired, false, 0, 0, 0],
        [OrderState.CancelRequested, true, 0, 0, 0],
        [OrderState.Cancelled, true, 0, 0, 0],
        [OrderState.Cancelled, false, 0, 0, 0],
    ])(
        '%s, paid online %s: earned %i, pending %i, spent %i',
        (state, isPaidOnline, earned, pending, spent) => {
            expect(target({ state, isPaidOnline })).toEqual({
                earned,
                pending,
                spent,
            });
        },
    );

    it('counts an order with nothing to pay as not paid', () => {
        const free = { totalCents: 0, pointsDiscountCents: 2500 };
        expect(target(free)).toEqual({ earned: 0, pending: 0, spent: 500 });
        expect(
            target({ ...free, state: OrderState.NotPickedUp }).spent,
        ).toBe(0);
    });

    it('earns nothing on the deposit', () => {
        expect(
            target({ totalCents: 2380, depositCents: 30 }).pending,
        ).toBe(23);
    });

    it('follows a refund of a part, to a whole point', () => {
        const half = {
            totalCents: 2300,
            refundedCents: 1150,
            cause: PointsCause.Refunded,
        };
        expect(target(half)).toEqual({ earned: 0, pending: 12, spent: 50 });
        expect(
            target(
                { ...half, state: OrderState.PickedUp },
                { ...NOTHING, earned: 23, earnedAtMost: 23 },
            ),
        ).toEqual({ earned: 12, pending: 0, spent: 50 });
    });

    it('counts a second refund from what was earned at first', () => {
        expect(
            target(
                {
                    state: OrderState.PickedUp,
                    cause: PointsCause.Refunded,
                    refundedCents: 1500,
                },
                { ...EARNED, earned: 10 },
            ).earned,
        ).toBe(5);
    });

    it.each([
        [true, 0],
        [false, 10],
    ])(
        'after a refund of everything, taken back %s: %i left',
        (reverseOnCancel, earned) => {
            expect(
                target(
                    {
                        state: OrderState.PickedUp,
                        cause: PointsCause.Refunded,
                        refundedCents: 2000,
                        settings: { ...SETTINGS, reverseOnCancel },
                    },
                    { ...EARNED, earned: 10 },
                ),
            ).toEqual({ earned, pending: 0, spent: 0 });
        },
    );

    it.each([true, false])(
        'waits again after a step back, taken back %s',
        (reverseOnCancel) => {
            expect(
                target(
                    {
                        state: OrderState.Ready,
                        cause: PointsCause.StepBack,
                        settings: { ...SETTINGS, reverseOnCancel },
                    },
                    EARNED,
                ),
            ).toEqual({ earned: 0, pending: 20, spent: 100 });
        },
    );

    it('keeps what was earned when the settings change later', () => {
        const pickedUp = {
            state: OrderState.PickedUp,
            settings: {
                ...SETTINGS,
                enabled: false,
                pointValueHundredths: 900,
            },
        };
        expect(target(pickedUp, EARNED)).toEqual({
            earned: 20,
            pending: 0,
            spent: 100,
        });
        expect(target(pickedUp).earned).toBe(0);
    });

    it('gives nothing new at a refund of an order without points', () => {
        expect(
            target({
                state: OrderState.PickedUp,
                cause: PointsCause.Refunded,
                refundedCents: 500,
            }).earned,
        ).toBe(0);
    });
});

describe('readPosition', () => {
    it('adds up what is held, spent, pending and earned', () => {
        expect(
            readPosition([
                entry(PointsKind.Redeemed, -100, { point_value: 500 }),
                entry(PointsKind.Restored, 40),
                entry(PointsKind.Redeemed, -30, {
                    point_value: 700,
                    state: PointsState.Held,
                }),
                entry(PointsKind.Earned, 25, { state: PointsState.Void }),
                entry(PointsKind.Earned, 20),
                entry(PointsKind.Reversed, -5),
                entry(PointsKind.Manual, 500),
            ]),
        ).toEqual({
            earned: 15,
            earnedAtMost: 20,
            pending: 0,
            held: 30,
            spent: 60,
            pointValueHundredths: 500,
        });
    });

    it('starts again after a step back', () => {
        expect(
            readPosition([
                entry(PointsKind.Earned, 20),
                entry(PointsKind.Reversed, -20, {
                    cause: PointsCause.StepBack,
                }),
                entry(PointsKind.Earned, 15, { state: PointsState.Pending }),
            ]),
        ).toMatchObject({ earned: 0, earnedAtMost: 0, pending: 15 });
    });
});
