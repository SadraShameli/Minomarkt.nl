import { shownRefunds } from '@minomarkt/shared/shown-sums';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

const NOTHING = {
    differenceBackCents: 0,
    differenceOnItsWayCents: 0,
    refundedCents: 0,
    refundOnItsWayCents: 0,
};

function inState(state: RefundState, purpose: RefundPurpose) {
    return shownRefunds([{ amountCents: 500, purpose, state }]);
}

describe('what went back of an order', () => {
    it.each([
        [RefundState.Requested, { refundOnItsWayCents: 500 }],
        [RefundState.Waiting, { refundOnItsWayCents: 500 }],
        [RefundState.AtMollie, { refundedCents: 500 }],
        [RefundState.Done, { refundedCents: 500 }],
        [RefundState.Failed, {}],
    ])('counts a refund that is %s as the pay state does', (state, sums) => {
        expect(inState(state, RefundPurpose.Order)).toEqual({
            ...NOTHING,
            ...sums,
        });
    });

    it.each([
        [RefundState.Requested, { differenceOnItsWayCents: 500 }],
        [RefundState.Waiting, { differenceOnItsWayCents: 500 }],
        [RefundState.AtMollie, { differenceOnItsWayCents: 500 }],
        [RefundState.Done, { differenceBackCents: 500 }],
        [RefundState.Failed, {}],
    ])('names a difference that is %s by itself', (state, sums) => {
        expect(inState(state, RefundPurpose.Difference)).toEqual({
            ...NOTHING,
            ...sums,
        });
    });

    it('leaves out a payment that was sent back', () => {
        expect(
            shownRefunds([
                {
                    amountCents: 500,
                    ofReturnedPayment: true,
                    purpose: RefundPurpose.Order,
                    state: RefundState.Done,
                },
            ]),
        ).toEqual(NOTHING);
    });
});
