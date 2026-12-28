import { isPhone } from '@minomarkt/shared/phone';
import { Locale } from '@minomarkt/shared/values/locale';
import { shopWordsIn } from '@minomarkt/web/tests/shop-words-in';
import { describe, expect, it } from 'vitest';

import { checkoutEntry } from '~/features/checkout/schema';

const FILLED_IN = {
    email: '',
    firstName: 'Noor',
    lastName: '',
    note: '',
    phone: '020 000 1234',
    pickup: { day: '2027-01-13', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
};

function faultsOf(changes: object, locale: Locale = Locale.Dutch): string[] {
    const checked = checkoutEntry(shopWordsIn(locale), isPhone).safeParse({
        ...FILLED_IN,
        ...changes,
    });
    return checked.success
        ? []
        : checked.error.issues.map(({ message }) => message);
}

describe('checkoutEntry', () => {
    it('needs no last name, email address or note', () => {
        expect(faultsOf({})).toEqual([]);
    });

    it.each([
        [{ firstName: ' ' }, 'Voornaam is een verplicht veld.'],
        [{ phone: '' }, 'Vul een geldig telefoonnummer in.'],
        [{ phone: '123' }, 'Vul een geldig telefoonnummer in.'],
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

    it('says it in the language of the visitor', () => {
        expect(faultsOf({ phone: '123' }, Locale.Polish)).toEqual([
            'Podaj poprawny numer telefonu.',
        ]);
    });

    it('takes a foreign phone number', () => {
        expect(faultsOf({ phone: '+32 2 555 12 12' })).toEqual([]);
    });
});
