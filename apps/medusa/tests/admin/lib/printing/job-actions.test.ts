import {
    JobState,
    OrderState,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { buttonsOf, JobAction, WhyNot } from '~/admin/lib/printing/job-actions';

const { Cancel, PrintAgain, Release, Retry } = JobAction;
const STATION = { stationId: 'station' };

function inOrder(state: OrderState) {
    return {
        number: '1234',
        customerName: 'Sam Voorbeeld',
        totalCents: 1090,
        state,
        payState: PayState.Paid,
        way: WayToPay.Online,
        method: PayMethod.Ideal,
        openCents: 0,
        owedCents: 0,
        placedAt: '2027-01-09T14:05:00.000Z',
        pickup: null,
        toCollectCents: 0,
    };
}

function actionsIn(state: JobState): JobAction[] {
    return buttonsOf(
        { order: inOrder(OrderState.Received), state },
        STATION,
    ).map(({ action }) => action);
}

describe('the buttons of a print job', () => {
    it.each([
        [JobState.Held, [Release, Cancel]],
        [JobState.Queued, [Cancel]],
        [JobState.Claimed, []],
        [JobState.Submitting, []],
        [JobState.Submitted, [PrintAgain]],
        [JobState.Failed, [Retry, Cancel]],
        [JobState.Uncertain, [Retry]],
        [JobState.Cancelled, [PrintAgain]],
    ])('in %s are %j, for staff and owner', (state, actions) => {
        expect(actionsIn(state)).toEqual(actions);
    });

    it.each([
        OrderState.WaitingForPayment,
        OrderState.PaymentExpired,
        OrderState.CancelRequested,
        OrderState.Cancelled,
    ])(
        'say that an order in %s may not print, but can be cancelled',
        (state) => {
            const buttons = buttonsOf(
                { order: inOrder(state), state: JobState.Held },
                STATION,
            );
            expect(buttons).toEqual([
                { action: Release, whyNot: WhyNot.OrderNotPrintable },
                { action: Cancel, whyNot: null },
            ]);
        },
    );

    it('need a default station to release and to print again', () => {
        const without = { stationId: null };
        const order = inOrder(OrderState.Received);
        const reasonsIn = (state: JobState) =>
            buttonsOf({ order, state }, without).map(({ whyNot }) => whyNot);
        expect(reasonsIn(JobState.Held)).toEqual([WhyNot.NoStation, null]);
        expect(reasonsIn(JobState.Submitted)).toEqual([WhyNot.NoStation]);
        expect(reasonsIn(JobState.Failed)).toEqual([null, null]);
    });

    it('do not print an order that cannot be read', () => {
        expect(
            buttonsOf({ order: null, state: JobState.Cancelled }, STATION),
        ).toEqual([{ action: PrintAgain, whyNot: WhyNot.OrderNotPrintable }]);
    });
});
