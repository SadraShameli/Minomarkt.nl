import { isPhone } from '@minomarkt/shared/phone';
import type { Account } from '@minomarkt/shared/shapes/account';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    checkedDetails,
    type DetailsEntry,
    detailsOf,
    passwordChange,
} from '~/features/account/details/schema';

const signIn = translatorIn(Locale.Dutch, 'signIn');
const TEXTS = {
    account: translatorIn(Locale.Dutch, 'account'),
    common: translatorIn(Locale.Dutch, 'common'),
    signIn,
};

const ACCOUNT = {
    customerId: 'cus_1',
    displayName: 'Noor',
    email: 'noor@example.test',
    firstName: 'Noor',
    hasPassword: true,
    lastName: 'Verzonnen',
} as Account;

function faultsOf(
    changes: Partial<DetailsEntry>,
    account: Partial<Account> = {},
): Record<string, string> {
    const checked = checkedDetails(
        TEXTS,
        { ...ACCOUNT, ...account },
        isPhone,
    ).safeParse({
        ...detailsOf(ACCOUNT, null),
        ...changes,
    });
    return checked.success
        ? {}
        : Object.fromEntries(
              checked.error.issues
                  .toReversed()
                  .map(({ message, path }) => [path.join('.'), message]),
          );
}

describe('the details of an account', () => {
    it('may leave the whole address empty', () => {
        expect(faultsOf({})).toEqual({});
    });

    it('needs the three names and an address', () => {
        expect(
            faultsOf({
                displayName: ' ',
                email: '',
                firstName: '',
                lastName: '',
            }),
        ).toEqual({
            displayName: 'Weergavenaam is een verplicht veld.',
            email: 'E-mailadres is een verplicht veld.',
            firstName: 'Voornaam is een verplicht veld.',
            lastName: 'Achternaam is een verplicht veld.',
        });
    });

    it('asks the password only for another email address', () => {
        const other = { email: 'anders@example.test' };
        expect(faultsOf(other)).toEqual({
            currentPassword:
                'Vul je huidige wachtwoord in om je e-mailadres te wijzigen.',
        });
        expect(faultsOf({ ...other, currentPassword: 'invented' })).toEqual({});
        expect(faultsOf(other, { hasPassword: false })).toEqual({});
        expect(faultsOf({ email: ' NOOR@example.test ' })).toEqual({});
    });

    it('checks a postcode and a phone number that are filled in', () => {
        expect(faultsOf({ phone: '12', postal_code: '123' })).toEqual({
            phone: 'Vul een geldig telefoonnummer in.',
            postal_code: 'Vul een postcode in zoals 1234 AB.',
        });
    });
});

describe('another password', () => {
    it.each([
        ['', 'nieuw-woord', 'nieuw-woord', 'Vul je huidige wachtwoord in.'],
        ['oud', 'kort', 'kort', 'Gebruik minimaal 8 tekens.'],
        [
            'oud',
            'nieuw-woord',
            'ander-woord',
            'Wachtwoorden komen niet overeen.',
        ],
    ])('explains "%s", "%s", "%s"', (current, password, repeated, text) => {
        const checked = passwordChange(signIn).safeParse({
            currentPassword: current,
            password,
            repeated,
        });
        expect(checked.error?.issues.map(({ message }) => message)).toEqual([
            text,
        ]);
    });
});
