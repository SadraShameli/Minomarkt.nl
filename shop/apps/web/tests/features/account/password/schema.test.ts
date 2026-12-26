import { describe, expect, it } from 'vitest';

import { NewPasswordEntry } from '~/features/account/password/schema';

function faultsOf(password: string, repeated: string) {
    const result = NewPasswordEntry.safeParse({ password, repeated });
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
