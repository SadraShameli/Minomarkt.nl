import {
    mollieLocale,
    speaksAtMollie,
} from '@minomarkt/shared/mollie-locale';
import { LOCALES } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

it('asks Mollie for the language of the customer, or else English', () => {
    expect(LOCALES.map((locale) => [locale, mollieLocale(locale)])).toEqual([
        ['nl', 'nl_NL'],
        ['en', 'en_GB'],
        ['de', 'de_DE'],
        ['tr', 'tr_TR'],
        ['ar', 'en_GB'],
        ['fa', 'en_GB'],
        ['pl', 'pl_PL'],
        ['uk', 'en_GB'],
    ]);
    expect(LOCALES.filter((locale) => !speaksAtMollie(locale))).toEqual([
        'ar',
        'fa',
        'uk',
    ]);
});
