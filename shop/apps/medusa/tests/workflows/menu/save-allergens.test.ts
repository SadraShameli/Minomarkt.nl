import { AllergenConsent } from '@minomarkt/shared/shapes/own-dishes';
import { describe, expect, it } from 'vitest';

import { consentOf } from '../../../src/workflows/menu/save-allergens.ts';

const AGREED = new Date('2027-01-09T12:00:00.000Z');

describe('the state of the consent', () => {
    it.each([
        ['a time', ['milk'], AGREED, AllergenConsent.Given],
        ['a time and an empty list', [], AGREED, AllergenConsent.Given],
        ['a moved list', ['milk'], null, AllergenConsent.ToAsk],
        ['an empty moved list', [], null, AllergenConsent.None],
        ['nothing', null, null, AllergenConsent.None],
    ])('with %s', (_, allergens, agreedAt, state) => {
        expect(consentOf({ allergens, allergens_consent_at: agreedAt })).toBe(
            state,
        );
    });
});
