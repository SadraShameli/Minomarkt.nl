import { OrderState } from '@minomarkt/shared/values/order';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import { actionOfStep } from '~/workflows/orders/log-step';

describe('actionOfStep', () => {
    it.each([
        [OrderState.Received, OrderState.Preparing],
        [OrderState.Preparing, OrderState.Ready],
        [OrderState.Ready, OrderState.PickedUp],
        [OrderState.Ready, OrderState.NotPickedUp],
        [OrderState.NotPickedUp, OrderState.PickedUp],
    ])('logs %s to %s as a step', (from, to) => {
        expect(actionOfStep({ from_state: from, to_state: to })).toBe(
            StaffAction.OrderStep,
        );
    });

    it.each([
        [OrderState.Preparing, OrderState.Received],
        [OrderState.Ready, OrderState.Preparing],
        [OrderState.PickedUp, OrderState.Ready],
    ])('logs %s to %s as a step back', (from, to) => {
        expect(actionOfStep({ from_state: from, to_state: to })).toBe(
            StaffAction.OrderCorrectStep,
        );
    });

    it.each([
        [null, OrderState.WaitingForPayment],
        [null, OrderState.Received],
        [OrderState.WaitingForPayment, OrderState.Received],
        [OrderState.WaitingForPayment, OrderState.PaymentExpired],
        [OrderState.Received, OrderState.CancelRequested],
        [OrderState.CancelRequested, OrderState.Cancelled],
    ])('leaves %s to %s to who does it', (from, to) => {
        expect(actionOfStep({ from_state: from, to_state: to })).toBeNull();
    });
});
