import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { describe, expect, it } from 'vitest';

import {
    NOBODY,
    savedAddressesOf,
    startCollector,
} from '~/features/checkout/start-contact';

const HOME: MedusaAddress = {
    address_1: 'Voorbeeldstraat 1',
    address_2: null,
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: null,
    country_code: 'nl',
    first_name: 'Noor',
    id: 'home',
    is_default_shipping: true,
    last_name: 'Voorbeeld',
    phone: '0200001234',
    postal_code: '1234 AB',
};
const WORK = {
    ...HOME,
    address_name: null,
    first_name: 'Sam',
    id: 'work',
    is_default_shipping: false,
};
const ADDRESSES = savedAddressesOf([WORK, HOME]);
const FROM_HOME = {
    firstName: 'Noor',
    lastName: 'Voorbeeld',
    phone: '0200001234',
};

describe('saved addresses', () => {
    it('puts the default first and gives each a name', () => {
        expect(ADDRESSES.map(({ title }) => title)).toEqual([
            'Thuis',
            'Sam Voorbeeld',
        ]);
        expect(ADDRESSES[0]?.lines).toEqual([
            'Voorbeeldstraat 1',
            '1234 AB Voorbeeldstad',
        ]);
    });

    it('never replaces what was typed', () => {
        const typed = { ...NOBODY, firstName: 'Robin' };
        expect(startCollector(typed, FROM_HOME, ADDRESSES)).toEqual(typed);
    });

    it('fills in from the account, else from the default address', () => {
        const account = { ...FROM_HOME, firstName: 'Robin' };
        expect(startCollector(NOBODY, account, ADDRESSES)).toEqual(account);
        expect(
            startCollector(NOBODY, { ...account, phone: '' }, ADDRESSES),
        ).toEqual(FROM_HOME);
        expect(startCollector(NOBODY, null, [])).toEqual(NOBODY);
    });

    it('fills in from the first address when none is the default', () => {
        const [home, ...others] = ADDRESSES;
        const without = [
            ...(home ? [{ ...home, isDefault: false }] : []),
            ...others,
        ];
        expect(startCollector(NOBODY, null, without)).toEqual(FROM_HOME);
    });
});
