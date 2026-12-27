import { describe, expect, it, vi } from 'vitest';

import {
    isDefaultAfterSaving,
    nextDefaultAfterRemoving,
} from '~/workflows/customers/correct-address';
import { Correction } from '~/workflows/customers/correction-input';

vi.mock('~/workflows/access/log-action', () => ({
    logAction: vi.fn(),
}));

const ADDRESS = {
    address_1: 'Voorbeeldstraat',
    address_2: '12 b',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: '',
    first_name: '',
    is_default_shipping: false,
    last_name: '',
    phone: '',
    postal_code: '1234 ab',
};

const newAddress = (changes: object = {}) => ({
    address: { ...ADDRESS, ...changes },
    addressId: null,
    seen: null,
    work: 'address',
});

const HOME = { id: 'home', is_default_shipping: true };
const WORK = { id: 'work', is_default_shipping: false };

describe('one default address', () => {
    it.each([
        ['the first one', [], null, false, true],
        ['a second one', [HOME], null, false, false],
        ['a chosen one', [HOME], null, true, true],
        [
            'the default that is saved without the mark',
            [HOME, WORK],
            'home',
            false,
            true,
        ],
        ['another one', [HOME, WORK], 'work', false, false],
    ])('is kept for %s', (_, addresses, id, isWanted, isDefault) => {
        expect(isDefaultAfterSaving(addresses, id, isWanted)).toBe(isDefault);
    });

    it('moves when the default is removed', () => {
        expect(nextDefaultAfterRemoving([HOME, WORK], 'home')).toBe('work');
        expect(nextDefaultAfterRemoving([HOME, WORK], 'work')).toBeNull();
        expect(nextDefaultAfterRemoving([HOME], 'home')).toBeNull();
    });
});

describe('the fields of a correction', () => {
    it('writes a postcode in one way', () => {
        expect(Correction.parse(newAddress())).toMatchObject({
            address: { postal_code: '1234AB' },
        });
    });

    it.each([
        ['postal_code', '12345'],
        ['address_1', ' '],
        ['address_2', ''],
        ['city', ''],
        ['phone', '123'],
        ['company', 'a'.repeat(101)],
    ])('refuses a wrong %s', (field, value) => {
        const result = Correction.safeParse(newAddress({ [field]: value }));
        expect(result.error?.issues[0]?.path).toEqual(['address', field]);
    });

    it('cleans a phone number and an email address', () => {
        expect(
            Correction.parse({
                firstName: 'Noor',
                lastName: '',
                phone: '06 12 34 56 78',
                seen: { firstName: 'Noor', lastName: '', phone: '' },
                work: 'details',
            }),
        ).toMatchObject({ phone: '+31612345678' });
        expect(
            Correction.parse({
                email: ' Noor@Example.TEST ',
                work: 'email',
            }),
        ).toMatchObject({ email: 'noor@example.test' });
    });

    it('changes no address without what was seen', () => {
        const change = { ...newAddress(), addressId: 'cuaddr_1' };
        expect(Correction.safeParse(change).error?.issues[0]?.path).toEqual([
            'seen',
        ]);
        expect(
            Correction.safeParse({ ...change, seen: 'seen_1' }).success,
        ).toBe(true);
    });
});
