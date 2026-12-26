import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    CORRECT_STEPS,
    ORDER_STEPS,
} from '@minomarkt/shared/values/order-steps';
import { describe, expect, it } from 'vitest';

import {
    columnsAfterStep,
    judgeStep,
    type OrderRow,
    StepKind,
} from '../../../src/modules/orders/history.ts';

const STATES = Object.values(OrderState);
const EARLIER = new Date('2027-01-09T15:00:00Z');
const NOW = new Date('2027-01-09T16:00:00Z');
const HOLD_END = new Date('2027-01-09T16:15:00Z');

const RECORD: OrderRow = {
    id: 'ordrec_invented',
    order_id: 'order_invented',
    state: OrderState.Ready,
    visible_number: 1001,
    access_key: 'invented',
    way_to_pay: 'cash',
    channel: 'site',
    email_key: null,
    phone_key: null,
    origin: null,
    origin_detail: null,
    hold_until: HOLD_END,
    preorder_day: null,
    review_notice: false,
    review_objection: false,
    pickup_confirmed: true,
    handed_over_together: false,
    measuring: null,
    google_review_asked_at: null,
    wants_account: false,
    withdrawal_asked_at: null,
    placed_at: EARLIER,
    received_at: EARLIER,
    picked_up_at: EARLIER,
    ended_at: EARLIER,
    created_at: EARLIER,
    updated_at: EARLIER,
    deleted_at: null,
};

function judge(
    from: OrderState | null,
    to: OrderState,
    kind: StepKind = StepKind.Forward,
    seenState: OrderState | null = null,
) {
    return judgeStep({ from, to, kind, seenState });
}

describe('judgeStep', () => {
    it.each([
        [StepKind.Forward, ORDER_STEPS],
        [StepKind.Correction, CORRECT_STEPS],
    ])('allows only the %s steps of the map', (kind, steps) => {
        for (const from of STATES) {
            for (const to of STATES.filter((state) => state !== from)) {
                expect(judge(from, to, kind) === null).toBe(
                    steps[from].includes(to),
                );
            }
        }
    });

    it('starts only as waiting or received', () => {
        expect(STATES.filter((to) => judge(null, to) === null)).toEqual([
            OrderState.WaitingForPayment,
            OrderState.Received,
        ]);
    });

    it('says that a step was done already', () => {
        for (const state of STATES) {
            expect(judge(state, state)).toBe(ProblemCode.AlreadyDone);
        }
        expect(
            judge(OrderState.Cancelled, OrderState.CancelRequested),
        ).toBe(ProblemCode.AlreadyDone);
    });

    it('refuses when the person saw another state', () => {
        const step = [
            OrderState.Received,
            OrderState.CancelRequested,
            StepKind.Forward,
        ] as const;
        expect(judge(...step, OrderState.Received)).toBeNull();
        expect(judge(...step, OrderState.WaitingForPayment)).toBe(
            ProblemCode.ChangedMeanwhile,
        );
    });
});

describe('columnsAfterStep', () => {
    it.each(STATES)('sets the moments of %s', (state) => {
        const isFinal = [
            OrderState.PickedUp,
            OrderState.NotPickedUp,
            OrderState.Cancelled,
        ].some((final) => final === state);
        expect(columnsAfterStep(RECORD, state, NOW, HOLD_END)).toEqual({
            id: RECORD.id,
            state,
            hold_until:
                state === OrderState.WaitingForPayment ? HOLD_END : null,
            received_at: EARLIER,
            picked_up_at: state === OrderState.PickedUp ? NOW : null,
            ended_at: isFinal ? NOW : null,
        });
    });

    it('notes the first time an order is received', () => {
        const first = { ...RECORD, received_at: null };
        expect(
            columnsAfterStep(first, OrderState.Received, NOW, null)
                .received_at,
        ).toBe(NOW);
    });
});
