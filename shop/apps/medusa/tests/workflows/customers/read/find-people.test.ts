import { ActorKind } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    phoneDigitsOf,
    toFoundPerson,
} from '../../../../src/workflows/customers/read/find-people.ts';
import type { PersonRow } from '../../../../src/workflows/customers/read/person-rows.ts';

const ROW: PersonRow = {
    customer_id: null,
    email: null,
    first_name: 'Noor',
    first_order: 'order_first',
    has_account: false,
    known_first_name: null,
    known_last_name: null,
    known_phone: null,
    known_since: null,
    last_name: 'Verzonnen',
    last_order_at: new Date('2027-01-09T12:00:00Z'),
    orders: 2,
    phone: '+31612345678',
    picked_up: 1,
    same_email: false,
};

describe('phoneDigitsOf', () => {
    it.each([
        '06 12 34 56 78',
        '0612345678',
        '+31612345678',
        '31612345678',
        '0031 6 1234 5678',
        '+31 (0)6-12345678',
    ])('reads %s as one number', (words) => {
        expect(phoneDigitsOf(words)).toBe('612345678');
    });

    it('takes a part of at least 6 digits', () => {
        expect(phoneDigitsOf('345678')).toBe('345678');
        expect(phoneDigitsOf('45678')).toBeNull();
    });

    it('is no number with letters in it', () => {
        expect(phoneDigitsOf('noor123456')).toBeNull();
    });
});

describe('toFoundPerson', () => {
    it('shows a guest with the details of the latest order', () => {
        expect(
            toFoundPerson({ ...ROW, known_first_name: 'Oude naam' }),
        ).toEqual({
            contact: {
                email: null,
                firstName: 'Noor',
                lastName: 'Verzonnen',
                phone: '+31612345678',
            },
            customerId: null,
            customerSince: null,
            guestKey: 'order_first',
            kind: ActorKind.Guest,
            lastOrderAt: '2027-01-09T12:00:00.000Z',
            orders: 2,
            pickedUpOrders: 1,
            sameEmailAsAnother: false,
        });
    });

    it('shows an account with its own details first', () => {
        const person = toFoundPerson({
            ...ROW,
            customer_id: 'cus_invented',
            has_account: true,
            known_first_name: 'Sem',
            known_since: new Date('2026-05-01T10:00:00Z'),
        });
        expect(person).toMatchObject({
            contact: {
                firstName: 'Sem',
                lastName: '',
                phone: '+31612345678',
            },
            customerId: 'cus_invented',
            customerSince: '2026-05-01T10:00:00.000Z',
            guestKey: null,
            kind: ActorKind.Customer,
        });
    });
});
