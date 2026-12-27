import { describe, expect, it } from 'vitest';

import { filledParts } from '~/features/checkout/filled-parts';
import {
    CheckoutPart,
    NO_PART,
    partInView,
    partsDone,
} from '~/features/checkout/steps-done';

const FILLED_IN = {
    firstName: 'Noor',
    hasPhone: true,
    hasTime: true,
    isPickupConfirmed: true,
};

describe('filledParts', () => {
    it('needs a first name and a phone number that works', () => {
        expect(filledParts(FILLED_IN)).toEqual({
            [CheckoutPart.Details]: true,
            [CheckoutPart.Pickup]: true,
            [CheckoutPart.Payment]: true,
        });
        expect(
            filledParts({ ...FILLED_IN, firstName: ' ' })[CheckoutPart.Details],
        ).toBe(false);
        expect(
            filledParts({ ...FILLED_IN, hasPhone: false })[
                CheckoutPart.Details
            ],
        ).toBe(false);
    });

    it('looks at time and box apart', () => {
        expect(
            filledParts({
                ...FILLED_IN,
                hasTime: false,
                isPickupConfirmed: false,
            }),
        ).toEqual({ ...NO_PART, [CheckoutPart.Details]: true });
    });
});

describe('partInView', () => {
    it('starts at the details', () => {
        expect(partInView(NO_PART, false)).toBe(CheckoutPart.Details);
    });

    it('takes the last part above the reading line', () => {
        const reached = {
            ...NO_PART,
            [CheckoutPart.Details]: true,
            [CheckoutPart.Pickup]: true,
        };
        expect(partInView(reached, false)).toBe(CheckoutPart.Pickup);
        expect(partInView(reached, true)).toBe(CheckoutPart.Payment);
    });
});

describe('partsDone', () => {
    it('checks a part only when it is filled in and was looked at', () => {
        const filled = filledParts(FILLED_IN);
        expect(partsDone(filled, NO_PART)).toEqual(NO_PART);
        expect(
            partsDone(filled, { ...NO_PART, [CheckoutPart.Pickup]: true }),
        ).toEqual({ ...NO_PART, [CheckoutPart.Pickup]: true });
        expect(partsDone(NO_PART, filled)).toEqual(NO_PART);
    });
});
