import type { RefundOrderInput } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { describe, expect, it, vi } from 'vitest';

import { isCancel } from '~/workflows/refunds/preview-refund';
import {
    refundToSave,
    stockToGiveBack,
} from '~/workflows/refunds/refund-order';

vi.mock('~/workflows/orders/whole-order', () => ({
    withMoneyFirst: (_orderId: string, steps: () => unknown) => steps(),
    withWholeOrder: (_orderId: string, steps: () => unknown) => steps(),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlert: vi.fn(),
    raiseAlertAlone: vi.fn(),
}));
vi.mock('~/workflows/refunds/cancel-order', () => ({
    startCancel: vi.fn(),
}));

const INPUT: RefundOrderInput = {
    actor: {
        kind: ActorKind.Staff,
        staffId: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
    },
    channel: Channel.Dashboard,
    key: 'key-invented-1',
    orderId: 'order_invented',
    previewKey: 'preview_invented',
    target: { what: 'all' },
    reason: 'Verzonnen',
    stock: [],
};

describe('isCancel', () => {
    const money = { leftToRefundCents: 2500, onTheWayCents: 0 };
    const everything = { amountCents: 2500, owedDifferenceCents: 0 };

    it.each([
        [OrderState.Received, true],
        [OrderState.Preparing, true],
        [OrderState.Ready, true],
        [OrderState.NotPickedUp, true],
        [OrderState.PickedUp, false],
        [OrderState.CancelRequested, false],
        [OrderState.Cancelled, false],
    ])('refunding everything in %s cancels: %s', (state, cancels) => {
        expect(isCancel(state, money, everything)).toBe(cancels);
    });

    it('does not cancel for a part, or a refund on the way', () => {
        const part = { amountCents: 2499, owedDifferenceCents: 0 };
        expect(isCancel(OrderState.Received, money, part)).toBe(false);
        expect(
            isCancel(
                OrderState.Received,
                { ...money, onTheWayCents: 300 },
                everything,
            ),
        ).toBe(false);
    });

    it('never cancels for only a difference', () => {
        expect(
            isCancel(
                OrderState.Received,
                { leftToRefundCents: 550, onTheWayCents: 0 },
                { amountCents: 550, owedDifferenceCents: 550 },
            ),
        ).toBe(false);
    });
});

describe('refundToSave', () => {
    it('saves the amount that was shown', () => {
        expect(refundToSave(INPUT, { amountCents: 1950 })).toEqual({
            orderId: 'order_invented',
            amountCents: 1950,
            source: 'staff',
            person: { id: 'staff_owner', name: 'Invented Owner' },
            reason: 'Verzonnen',
        });
    });

    it('saves the chosen pieces, so the last piece gives what is left', () => {
        const lines = [{ lineId: 'soup', pieces: 1 }];
        const refund = refundToSave(
            { ...INPUT, target: { what: 'lines', lines } },
            { amountCents: 550 },
        );
        expect(refund.lines).toEqual(lines);
        expect(refund.amountCents).toBeUndefined();
    });
});

describe('stockToGiveBack', () => {
    it('gives back only what was asked and answered with yes', () => {
        const questions = [
            { lineId: 'soup', choiceId: null, name: 'Soep', pieces: 2 },
            { lineId: 'soup', choiceId: 'bread', name: 'Brood', pieces: 1 },
            { lineId: 'grill', choiceId: null, name: 'Grill', pieces: 1 },
        ];
        expect(
            stockToGiveBack(questions, [
                { lineId: 'soup', choiceId: null, backInStock: true },
                { lineId: 'soup', choiceId: 'bread', backInStock: true },
                { lineId: 'grill', choiceId: null, backInStock: false },
                { lineId: 'unknown', choiceId: null, backInStock: true },
            ]),
        ).toEqual({
            dishes: [{ lineId: 'soup', pieces: 2 }],
            choices: [{ lineId: 'soup', choiceId: 'bread', pieces: 1 }],
        });
    });
});
