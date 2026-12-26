import { OrderState } from '@minomarkt/shared/values/order';
import { expect, it } from 'vitest';

import { mayAskForReview } from '../../../src/workflows/checkout/ask-review-question.ts';

const ASKED = new Date('2027-01-09T16:30:00.000Z');

it.each([
    [OrderState.Received, true],
    [OrderState.PickedUp, true],
    [OrderState.WaitingForPayment, false],
    [OrderState.NotPickedUp, false],
    [OrderState.Cancelled, false],
])('may ask in %s: %s', (state, may) => {
    expect(mayAskForReview({ google_review_asked_at: null, state })).toBe(may);
    expect(mayAskForReview({ google_review_asked_at: ASKED, state })).toBe(
        false,
    );
});
