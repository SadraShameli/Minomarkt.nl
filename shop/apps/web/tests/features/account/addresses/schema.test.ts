import { describe, expect, it } from 'vitest';

import {
    AddressEntry,
    addressOfEntry,
    EMPTY_ADDRESS,
    entryOfAddress,
    postcodeText,
} from '~/features/account/addresses/schema';

const ENTRY = {
    ...EMPTY_ADDRESS,
    city: 'Voorbeeldstad',
    number: '12a',
    postcode: '1234 ab',
    street: 'Voorbeeldstraat',
};
const OWN = { firstName: 'Sam', lastName: 'Voorbeeld' };

function faultsOf(change: Partial<AddressEntry>): string[] {
    const result = AddressEntry.safeParse({ ...ENTRY, ...change });
    return (result.error?.issues ?? []).map(({ message }) => message);
}

describe('an address', () => {
    it('needs postcode, number, street and place', () => {
        expect(
            faultsOf({ city: '', number: ' ', postcode: '', street: '' }).sort(),
        ).toEqual([
            'Nummer en toevoeging is een verplicht veld.',
            'Plaats is een verplicht veld.',
            'Postcode is een verplicht veld.',
            'Straat is een verplicht veld.',
        ]);
    });

    it('needs nothing else', () => {
        expect(faultsOf({})).toEqual([]);
    });

    it.each(['1234', '1234 ABC', 'AB 1234'])(
        'refuses the postcode %s',
        (postcode) => {
            expect(faultsOf({ postcode })).toEqual([
                'Vul een postcode in zoals 1234 AB.',
            ]);
        },
    );

    it('refuses a phone number that cannot exist', () => {
        expect(faultsOf({ phone: '123' })).toEqual([
            'Vul een geldig telefoonnummer in.',
        ]);
        expect(faultsOf({ phone: '06 12345678' })).toEqual([]);
    });
});

describe('the address in Medusa', () => {
    it('takes the names of the account when they are empty', () => {
        expect(addressOfEntry(ENTRY, OWN)).toEqual({
            address_1: 'Voorbeeldstraat',
            address_2: '12a',
            address_name: '',
            city: 'Voorbeeldstad',
            company: '',
            country_code: 'nl',
            first_name: 'Sam',
            is_default_shipping: false,
            last_name: 'Voorbeeld',
            phone: '',
            postal_code: '1234AB',
        });
    });

    it('comes back as it was typed', () => {
        const address = {
            ...addressOfEntry({ ...ENTRY, label: 'Thuis' }, OWN),
            id: 'addr_1',
        };
        expect(
            entryOfAddress({
                address_1: null,
                address_2: null,
                address_name: null,
                city: null,
                company: null,
                country_code: null,
                first_name: null,
                is_default_shipping: false,
                last_name: null,
                phone: null,
                postal_code: null,
                ...address,
            }),
        ).toEqual({
            ...ENTRY,
            firstName: 'Sam',
            label: 'Thuis',
            lastName: 'Voorbeeld',
            postcode: '1234 AB',
        });
    });

    it('writes a postcode the usual way', () => {
        expect(postcodeText('1234ab')).toBe('1234 AB');
        expect(postcodeText('iets')).toBe('iets');
    });
});
