import { amountText } from '@minomarkt/shared/amounts';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    conditionsOf,
    offerAmount,
    welcomeState,
} from '~/features/cart/welcome/welcome-state';

const WORDS = translatorIn(Locale.Dutch, 'cart.welcome');
const FIRST = 'Geldt voor je eerste online bestelling bij Mino.';
const LAST =
    'Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes.';

describe('the welcome offer', () => {
    it.each([
        [1000, null, '10%'],
        [1250, null, '12,5%'],
        [null, 500, amountText(500)],
    ])('writes %o and %o as %s', (percentHundredths, amountCents, text) => {
        expect(
            offerAmount({ amountCents, percentHundredths }, Locale.Dutch),
        ).toBe(text);
    });

    it('names the minimum and the end only when they are there', () => {
        expect(
            conditionsOf(
                { endsOn: null, minimumCents: null },
                WORDS,
                Locale.Dutch,
            ),
        ).toEqual([
            FIRST,
            LAST,
        ]);
        expect(
            conditionsOf(
                { endsOn: '2027-03-31', minimumCents: 1500 },
                WORDS,
                Locale.Dutch,
            ),
        ).toEqual([
            FIRST,
            `Vanaf ${amountText(1500)} aan producten.`,
            'Geldig tot en met 31 maart 2027.',
            LAST,
        ]);
    });

    it.each([
        [false, false, 'available'],
        [false, true, 'applied'],
        [true, false, 'used'],
        [true, true, 'used'],
    ])(
        'knows its state: ordered before %o, applied %o',
        (hasOrderedBefore, isApplied, state) => {
            expect(welcomeState({ hasOrderedBefore, isApplied })).toBe(state);
        },
    );
});
