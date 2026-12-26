import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    actionsFor,
    OrderAction,
    whyNotNow,
} from '../../../../src/admin/lib/orders/actions-per-state.ts';

const A = OrderAction;

const TABLE: readonly (readonly [
    OrderState,
    readonly OrderAction[],
    readonly OrderAction[],
])[] = [
    [OrderState.WaitingForPayment, [A.Cancel], [A.Change, A.ChangeContact]],
    [OrderState.PaymentExpired, [A.Cancel], [A.ChangeContact]],
    [
        OrderState.Received,
        [A.Prepare, A.Delay, A.Cancel],
        [A.Move, A.Change, A.ChangeContact, A.Refund],
    ],
    [
        OrderState.Preparing,
        [A.MakeReady, A.Delay, A.Cancel],
        [A.Move, A.Change, A.ChangeContact, A.Refund, A.CorrectStep],
    ],
    [
        OrderState.Ready,
        [A.HandOver, A.NotPickedUp, A.Cancel],
        [A.Move, A.ChangeContact, A.Refund, A.CorrectStep],
    ],
    [OrderState.PickedUp, [], [A.Refund, A.CorrectStep]],
    [
        OrderState.NotPickedUp,
        [A.HandOverAfterAll, A.Cancel],
        [A.ChangeContact, A.Refund],
    ],
    [OrderState.CancelRequested, [A.CancelAgain], [A.RecordRefund]],
    [OrderState.Cancelled, [], []],
];

describe('actionsFor', () => {
    it('knows every state', () => {
        expect(TABLE.map(([state]) => state).toSorted()).toEqual(
            Object.values(OrderState).toSorted(),
        );
    });

    it.each(TABLE)('%s', (state, staff, owner) => {
        expect(actionsFor(state, Role.Staff)).toEqual(staff);
        expect(actionsFor(state, Role.Owner)).toEqual([...staff, ...owner]);
    });

    it('lets the owner finish a refund that failed after a cancel', () => {
        const { Cancelled } = OrderState;
        expect(actionsFor(Cancelled, Role.Owner, true)).toEqual([
            A.RefundAgain,
            A.RecordRefund,
        ]);
        expect(actionsFor(Cancelled, Role.Staff, true)).toEqual([]);
    });

    it('lets the owner refund what the bank gave back after a cancel', () => {
        const { Cancelled } = OrderState;
        expect(actionsFor(Cancelled, Role.Owner, false, true)).toEqual([
            A.Refund,
            A.RecordRefund,
        ]);
        expect(actionsFor(Cancelled, Role.Owner)).toEqual([]);
        expect(actionsFor(Cancelled, Role.Staff, false, true)).toEqual([]);
    });
});

describe('whyNotNow', () => {
    const pickup = { day: '2027-01-09', end: '18:15', start: '18:00' };
    const at = (time: string): Date => new Date(`2027-01-09T${time}:00Z`);

    it('waits with "not picked up" until the time has ended', () => {
        expect(whyNotNow(A.NotPickedUp, { pickup }, at('17:10'))).toEqual({
            key: 'notNow.after',
            values: { time: '18:15' },
        });
        expect(whyNotNow(A.NotPickedUp, { pickup }, at('17:15'))).toBeNull();
    });

    it('delays only an order with a time', () => {
        expect(whyNotNow(A.Delay, { pickup: null }, at('12:00'))?.key).toBe(
            'notNow.noTime',
        );
        expect(whyNotNow(A.Delay, { pickup }, at('12:00'))).toBeNull();
    });

    it.each([
        [0, 0, 'notNow.notPaid'],
        [0, 1090, 'notNow.nothingToRefund'],
        [545, 1090, undefined],
    ])('refund with %i left of %i', (leftToRefundCents, paidCents, key) => {
        expect(
            whyNotNow(
                A.Refund,
                { leftToRefundCents, paidCents, pickup },
                at('12:00'),
            )?.key,
        ).toBe(key);
    });
});
