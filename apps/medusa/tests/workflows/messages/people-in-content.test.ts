import { describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import { peopleIn } from '~/workflows/messages/people-in-content';

import { pretendEnvironment } from './pretend-settings.ts';

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));

const EMAIL = 'anna@example.test';
const PHONE = '+31612345678';
const { emailKey } = personKeys({ email: EMAIL });
const { phoneKey } = personKeys({ phone: PHONE });

describe('the people in a message', () => {
    it.each([
        EMAIL,
        'Anna@Example.test',
        `Mail naar ${EMAIL}.`,
        `'${EMAIL}'`,
        `Anna <${EMAIL}>`,
        `https://example.test/?email=${EMAIL}&x=1`,
    ])('are known by the address in %s', (text) => {
        expect(peopleIn({ order: { notes: [{ text }] } })).toContain(emailKey);
    });

    it.each([
        PHONE,
        '0612345678',
        '06 12 34 56 78',
        '06-12345678',
        'Tafel 4 0612345678',
        'Bel 0612345678.',
    ])('are known by the number in %s', (phone) => {
        expect(peopleIn({ contact: { phone } })).toContain(phoneKey);
    });

    it('are named once, also from the text message', () => {
        expect(
            peopleIn({ a: EMAIL, b: EMAIL }, { phone: PHONE, values: null }),
        ).toEqual([emailKey, phoneKey]);
    });

    it('are none without an address or number', () => {
        expect(
            peopleIn({
                amountCents: 1200,
                at: '2027-01-10T11:00:00.000Z',
                id: 'order_01J00000000000000000000000',
                name: 'Anna',
            }),
        ).toEqual([]);
    });
});
