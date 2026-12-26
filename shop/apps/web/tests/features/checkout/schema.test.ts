import { describe, expect, it } from 'vitest';

import { CheckoutEntry } from '~/features/checkout/schema';

const FILLED_IN = {
    email: '',
    firstName: 'Noor',
    lastName: '',
    note: '',
    phone: '020 123 4567',
    pickup: { day: '2027-01-13', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    reviewRefused: false,
};

function faultsOf(changes: object): string[] {
    const checked = CheckoutEntry.safeParse({ ...FILLED_IN, ...changes });
    return checked.success
        ? []
        : checked.error.issues.map(({ message }) => message);
}

describe('CheckoutEntry', () => {
    it('needs no last name, email address or note', () => {
        expect(faultsOf({})).toEqual([]);
    });

    it.each([
        [{ firstName: ' ' }, 'Voornaam is een verplicht veld.'],
        [
            { phone: '123' },
            'Vul een geldig telefoonnummer in, zodat we je over je afhaalbestelling kunnen bereiken.',
        ],
        [{ email: 'gast@' }, 'Vul een geldig e-mailadres in.'],
        [{ firstName: 'a'.repeat(101) }, 'Gebruik maximaal 100 tekens.'],
        [{ lastName: 'a'.repeat(101) }, 'Gebruik maximaal 100 tekens.'],
        [{ note: 'a'.repeat(1001) }, 'Gebruik maximaal 1000 tekens.'],
        [{ pickup: null }, 'Kies een afhaalmoment om af te ronden.'],
        [
            { pickupConfirmed: false },
            'Bevestig dat je begrijpt dat dit een afhaalbestelling is voordat je doorgaat.',
        ],
    ])('says what is wrong in %o', (changes, text) => {
        expect(faultsOf(changes)).toEqual([text]);
    });

    it('takes a foreign phone number', () => {
        expect(faultsOf({ phone: '+32 2 555 12 12' })).toEqual([]);
    });
});
