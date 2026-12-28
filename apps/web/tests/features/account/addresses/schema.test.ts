import { isPhone } from '@minomarkt/shared/phone';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { shownPostcode } from '~/features/account/addresses/postcode';
import {
    type AddressEntry,
    checkedAddress,
    entryOf,
} from '~/features/account/addresses/schema';

const CheckedAddress = checkedAddress(
    {
        account: translatorIn(Locale.Dutch, 'account'),
        signIn: translatorIn(Locale.Dutch, 'signIn'),
    },
    isPhone,
);

const ENTRY: AddressEntry = {
    ...entryOf(null),
    address_1: 'Voorbeeldstraat',
    address_2: '1',
    city: 'Voorbeeldstad',
    postal_code: '1234 ab',
};

function faultsOf(changes: Partial<AddressEntry>) {
    const checked = CheckedAddress.safeParse({ ...ENTRY, ...changes });
    return Object.fromEntries(
        (checked.error?.issues ?? [])
            .toReversed()
            .map(({ message, path }) => [path.join(','), message]),
    );
}

describe('an address', () => {
    it('may leave out everything but the place', () => {
        expect(CheckedAddress.parse(ENTRY).postal_code).toBe('1234AB');
    });

    it('names every part that is missing', () => {
        expect(faultsOf(entryOf(null))).toEqual({
            address_1: 'Straat is een verplicht veld.',
            address_2: 'Nummer en toevoeging is een verplicht veld.',
            city: 'Plaats is een verplicht veld.',
            postal_code: 'Postcode is een verplicht veld.',
        });
    });

    it.each([
        [{ postal_code: '123 AB' }, 'Vul een postcode in zoals 1234 AB.'],
        [{ phone: '12' }, 'Vul een geldig telefoonnummer in.'],
        [{ company: 'a'.repeat(101) }, 'Gebruik maximaal 100 tekens.'],
    ])('explains %o', (changes, text) => {
        expect(Object.values(faultsOf(changes))).toEqual([text]);
    });

    it('shows a postcode with a space', () => {
        expect(shownPostcode('1234ab')).toBe('1234 AB');
        expect(shownPostcode('B-1000')).toBe('B-1000');
    });
});
