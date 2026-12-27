import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { newPasswordEntry } from '~/features/account/password/schema';

const entry = newPasswordEntry(translatorIn(Locale.Dutch, 'signIn'));

function faultsOf(password: string, repeated: string) {
    const result = entry.safeParse({ password, repeated });
    return (result.error?.issues ?? []).map(({ message, path }) => [
        path.join('.'),
        message,
    ]);
}

describe('a new password', () => {
    it('is accepted when both fields are the same', () => {
        expect(faultsOf('lang genoeg', 'lang genoeg')).toEqual([]);
    });

    it.each(['kort', '   kort   '])('needs eight letters: "%s"', (word) => {
        expect(faultsOf(word, word)).toEqual([
            ['password', 'Gebruik minimaal 8 tekens.'],
        ]);
    });

    it('has to be typed the same twice', () => {
        expect(faultsOf('lang genoeg', 'iets anders')).toEqual([
            ['repeated', 'Wachtwoorden komen niet overeen.'],
        ]);
    });

    it('names each empty field', () => {
        expect(faultsOf('', '')).toEqual([
            ['password', 'Nieuw wachtwoord is een verplicht veld.'],
            ['repeated', 'Bevestig nieuw wachtwoord is een verplicht veld.'],
        ]);
    });
});
