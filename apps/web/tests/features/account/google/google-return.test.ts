import { ProblemCode } from '@minomarkt/shared/problems';
import { AccountPlace, GooglePurpose } from '@minomarkt/shared/shapes/sign-in';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { expect, it } from 'vitest';

import {
    connectedAddress,
    GOOGLE_PARAMETER,
    readGoogleReturn,
    refusedAddress,
} from '~/features/account/google/google-return';

const t = translatorIn(Locale.Dutch, 'problems.account');

function textAt(address: string): string {
    const { searchParams } = new URL(address, 'https://shop.example.test');
    return readGoogleReturn(
        t,
        searchParams.get(GOOGLE_PARAMETER) ?? '',
        'Google-account gekoppeld.',
    ).text;
}

it('goes back to where Google was started', () => {
    expect(
        refusedAddress(ProblemCode.GoogleInUse, {
            purpose: GooglePurpose.Connect,
            returnTo: AccountPlace.Details,
        }),
    ).toBe('/account/bewerken/?google=google_in_use');
    expect(
        refusedAddress(ProblemCode.SignInFailed, {
            purpose: GooglePurpose.SignIn,
            returnTo: AccountPlace.Checkout,
        }),
    ).toBe('/account/?mino_return=checkout&google=sign_in_failed');
    expect(refusedAddress(ProblemCode.SignInFailed, null)).toBe(
        '/account/?google=sign_in_failed',
    );
});

it.each([
    [ProblemCode.AddressInUse, 'Er is al een account met dit e-mailadres.'],
    [ProblemCode.GoogleInUse, 'hoort al bij een ander account'],
    [ProblemCode.GoogleUnconfirmed, 'geen geverifieerd e-mailadres'],
    [ProblemCode.SignInFailed, 'Inloggen met Google is niet gelukt.'],
    [ProblemCode.TooManyAttempts, 'Te veel aanvragen.'],
    [ProblemCode.Busy, 'Inloggen met Google is niet gelukt.'],
])('explains %s', (code, text) => {
    expect(textAt(refusedAddress(code, null))).toContain(text);
});

it('says that Google is connected', () => {
    expect(textAt(connectedAddress())).toBe('Google-account gekoppeld.');
});
