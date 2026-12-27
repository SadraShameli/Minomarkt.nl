import { PointsSettings } from '@minomarkt/shared/settings/points';
import {
    OrderState,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';
import { describe, expect, it, vi } from 'vitest';

import { PointsCause } from '~/modules/points/service';
import { causeOfCheck } from '~/workflows/customers/check-order-points';
import {
    type OrderForPoints,
    type PointsPosition,
    readTarget,
} from '~/workflows/orders/order-points';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
}));

const LIVE = PointsSettings.parse({});

const SETTINGS = [
    ['the live values', LIVE],
    [
        'a maximum',
        {
            ...LIVE,
            maximumKind: PointsMaximum.Percent,
            maximumValue: 50,
        },
    ],
    ['rounding up', { ...LIVE, rounding: PointsRounding.Round }],
    ['points that are not taken back', { ...LIVE, reverseOnCancel: false }],
] as const;

const NOTHING: PointsPosition = {
    earned: 0,
    earnedAtMost: 0,
    held: 0,
    pending: 0,
    pointValueHundredths: 500,
    spent: 0,
};

const ORDER: OrderForPoints = {
    depositCents: 30,
    isPaidOnline: true,
    pointsDiscountCents: 500,
    refundedCents: 0,
    state: OrderState.Received,
    totalCents: 2380,
};

function check(
    changes: Partial<OrderForPoints>,
    settings: PointsSettings,
    position: PointsPosition = NOTHING,
) {
    const order = { ...ORDER, ...changes };
    const cause = causeOfCheck(order.state, {
        hasPending: position.pending > 0,
        rulesChangedSince: false,
    });
    const { earned, pending, spent } = readTarget(
        { ...order, cause, settings },
        position,
    );
    return { earned, pending, spent };
}

describe.each(SETTINGS)('the points of an order with %s', (_, settings) => {
    const total = settings.rounding === PointsRounding.Round ? 2390 : 2380;
    const earns = settings.rounding === PointsRounding.Round ? 24 : 23;
    const order = { totalCents: total };
    const earnedAll: PointsPosition = {
        ...NOTHING,
        earned: earns,
        earnedAtMost: earns,
        spent: 100,
    };

    it.each([
        [OrderState.WaitingForPayment, true, [0, 0, 100]],
        [OrderState.Received, true, [0, earns, 100]],
        [OrderState.Preparing, true, [0, earns, 100]],
        [OrderState.Ready, true, [0, earns, 100]],
        [OrderState.CancelRequested, true, [0, 0, 0]],
        [OrderState.PickedUp, true, [earns, 0, 100]],
        [OrderState.NotPickedUp, true, [0, 0, 100]],
        [OrderState.NotPickedUp, false, [0, 0, 0]],
        [OrderState.Cancelled, true, [0, 0, 0]],
        [OrderState.PaymentExpired, false, [0, 0, 0]],
    ] as const)(
        '%s, paid online %s',
        (state, isPaidOnline, [earned, pending, spent]) => {
            expect(check({ ...order, isPaidOnline, state }, settings)).toEqual({
                earned,
                pending,
                spent,
            });
        },
    );

    it('repairs a lost pickup', () => {
        expect(
            check({ ...order, state: OrderState.PickedUp }, settings, {
                ...NOTHING,
                pending: earns,
                spent: 100,
            }),
        ).toEqual({ earned: earns, pending: 0, spent: 100 });
    });

    it('follows a refund of half', () => {
        expect(
            check(
                {
                    ...order,
                    refundedCents: total / 2,
                    state: OrderState.PickedUp,
                },
                settings,
                earnedAll,
            ),
        ).toEqual({ earned: 12, pending: 0, spent: 50 });
    });

    it('follows a refund of everything after the pickup', () => {
        expect(
            check(
                {
                    ...order,
                    refundedCents: total,
                    state: OrderState.PickedUp,
                },
                settings,
                earnedAll,
            ),
        ).toEqual({
            earned: settings.reverseOnCancel ? 0 : earns,
            pending: 0,
            spent: 0,
        });
    });

    it('lets points wait again after a step back', () => {
        expect(
            check({ ...order, state: OrderState.Ready }, settings, earnedAll),
        ).toEqual({ earned: 0, pending: earns, spent: 100 });
    });

    it('takes returned points again when it is picked up after all', () => {
        expect(
            check(
                { ...order, isPaidOnline: false, state: OrderState.PickedUp },
                settings,
            ),
        ).toEqual({ earned: earns, pending: 0, spent: 100 });
    });
});

describe('rules that changed after the pickup', () => {
    const changed = { hasPending: false, rulesChangedSince: true };

    it('give an old order no new points', () => {
        const cause = causeOfCheck(OrderState.PickedUp, changed);
        expect(cause).toBe(PointsCause.Refunded);
        expect(
            readTarget(
                {
                    ...ORDER,
                    cause,
                    settings: LIVE,
                    state: OrderState.PickedUp,
                },
                NOTHING,
            ).earned,
        ).toBe(0);
    });

    it('still finish points that wait', () => {
        expect(
            causeOfCheck(OrderState.PickedUp, { ...changed, hasPending: true }),
        ).toBe(PointsCause.PickedUp);
    });
});
