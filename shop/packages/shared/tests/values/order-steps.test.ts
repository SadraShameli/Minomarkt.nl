import { describe, expect, it } from 'vitest';

import { OrderState, PayState } from '@minomarkt/shared/values/order';
import {
    CORRECT_STEPS,
    countsAsOrder,
    ORDER_STEPS,
    payState,
    TO_BE_PICKED_UP,
} from '@minomarkt/shared/values/order-steps';

type Step = readonly [from: OrderState, to: OrderState];

const allowed: readonly Step[] = [
    ['waiting_for_payment', 'payment_expired'],
    ['waiting_for_payment', 'received'],
    ['waiting_for_payment', 'cancel_requested'],
    ['payment_expired', 'waiting_for_payment'],
    ['payment_expired', 'received'],
    ['payment_expired', 'cancel_requested'],
    ['received', 'preparing'],
    ['received', 'cancel_requested'],
    ['preparing', 'ready'],
    ['preparing', 'cancel_requested'],
    ['ready', 'picked_up'],
    ['ready', 'not_picked_up'],
    ['ready', 'cancel_requested'],
    ['not_picked_up', 'picked_up'],
    ['not_picked_up', 'cancel_requested'],
    ['cancel_requested', 'cancelled'],
];

const refused: readonly Step[] = [
    ['waiting_for_payment', 'waiting_for_payment'],
    ['waiting_for_payment', 'preparing'],
    ['waiting_for_payment', 'ready'],
    ['waiting_for_payment', 'picked_up'],
    ['waiting_for_payment', 'not_picked_up'],
    ['waiting_for_payment', 'cancelled'],
    ['payment_expired', 'payment_expired'],
    ['payment_expired', 'preparing'],
    ['payment_expired', 'ready'],
    ['payment_expired', 'picked_up'],
    ['payment_expired', 'not_picked_up'],
    ['payment_expired', 'cancelled'],
    ['received', 'waiting_for_payment'],
    ['received', 'payment_expired'],
    ['received', 'received'],
    ['received', 'ready'],
    ['received', 'picked_up'],
    ['received', 'not_picked_up'],
    ['received', 'cancelled'],
    ['preparing', 'waiting_for_payment'],
    ['preparing', 'payment_expired'],
    ['preparing', 'received'],
    ['preparing', 'preparing'],
    ['preparing', 'picked_up'],
    ['preparing', 'not_picked_up'],
    ['preparing', 'cancelled'],
    ['ready', 'waiting_for_payment'],
    ['ready', 'payment_expired'],
    ['ready', 'received'],
    ['ready', 'preparing'],
    ['ready', 'ready'],
    ['ready', 'cancelled'],
    ['picked_up', 'waiting_for_payment'],
    ['picked_up', 'payment_expired'],
    ['picked_up', 'received'],
    ['picked_up', 'preparing'],
    ['picked_up', 'ready'],
    ['picked_up', 'picked_up'],
    ['picked_up', 'not_picked_up'],
    ['picked_up', 'cancel_requested'],
    ['picked_up', 'cancelled'],
    ['not_picked_up', 'waiting_for_payment'],
    ['not_picked_up', 'payment_expired'],
    ['not_picked_up', 'received'],
    ['not_picked_up', 'preparing'],
    ['not_picked_up', 'ready'],
    ['not_picked_up', 'not_picked_up'],
    ['not_picked_up', 'cancelled'],
    ['cancel_requested', 'waiting_for_payment'],
    ['cancel_requested', 'payment_expired'],
    ['cancel_requested', 'received'],
    ['cancel_requested', 'preparing'],
    ['cancel_requested', 'ready'],
    ['cancel_requested', 'picked_up'],
    ['cancel_requested', 'not_picked_up'],
    ['cancel_requested', 'cancel_requested'],
    ['cancelled', 'waiting_for_payment'],
    ['cancelled', 'payment_expired'],
    ['cancelled', 'received'],
    ['cancelled', 'preparing'],
    ['cancelled', 'ready'],
    ['cancelled', 'picked_up'],
    ['cancelled', 'not_picked_up'],
    ['cancelled', 'cancel_requested'],
    ['cancelled', 'cancelled'],
];

const corrections: readonly Step[] = [
    ['preparing', 'received'],
    ['ready', 'preparing'],
    ['picked_up', 'ready'],
];

const states = Object.values(OrderState);

describe('ORDER_STEPS', () => {
    it.each(allowed)('lets %s go to %s', (from, to) => {
        expect(ORDER_STEPS[from]).toContain(to);
    });

    it.each(refused)('keeps %s from going to %s', (from, to) => {
        expect(ORDER_STEPS[from]).not.toContain(to);
    });

    it('has every pair of states in one of the two lists', () => {
        const pairs = [...allowed, ...refused].map((step) => step.join(' '));
        expect(pairs).toHaveLength(states.length ** 2);
        expect(new Set(pairs).size).toBe(states.length ** 2);
    });
});

describe('CORRECT_STEPS', () => {
    it('holds only the three steps back', () => {
        const steps = states.flatMap((from) =>
            CORRECT_STEPS[from].map((to) => [from, to]),
        );
        expect(steps).toHaveLength(corrections.length);
        expect(steps).toEqual(expect.arrayContaining([...corrections]));
    });

    it.each(corrections)('is no normal step: %s to %s', (from, to) => {
        expect(ORDER_STEPS[from]).not.toContain(to);
    });
});

describe('TO_BE_PICKED_UP', () => {
    it('holds every state between the payment and the pickup', () => {
        expect(TO_BE_PICKED_UP).toEqual(['received', 'preparing', 'ready']);
    });
});

describe('countsAsOrder', () => {
    it('leaves out only cancelled, cancel requested and refunded', () => {
        const left = states.filter((state) => !countsAsOrder(state, false));
        expect(left.toSorted()).toEqual(['cancel_requested', 'cancelled']);
        expect(states.some((state) => countsAsOrder(state, true))).toBe(false);
    });
});

describe('payState', () => {
    it.each([
        [0, 0, 0, PayState.ToPay],
        [2500, 0, 0, PayState.Paid],
        [2500, 1, 0, PayState.PartRefunded],
        [2500, 2499, 0, PayState.PartRefunded],
        [2500, 2500, 0, PayState.Refunded],
        [2500, 0, 2500, PayState.ChargedBack],
        [2500, 550, 1950, PayState.ChargedBack],
    ])('paid %i, refunded %i, charged back %i is %s', (...input) => {
        const [paid, refunded, chargedBack, state] = input;
        expect(payState(paid, refunded, chargedBack)).toBe(state);
    });
});
