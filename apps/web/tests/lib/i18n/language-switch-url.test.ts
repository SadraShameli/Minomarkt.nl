import { expect, it } from 'vitest';

import {
    hasLanguageChoice,
    languageSwitchUrl,
    withoutLanguageChoice,
} from '~/lib/i18n/language-switch-url';

it.each([
    ['/winkelmandje/', '', '', 'en', '/en/cart/?taal=1'],
    [
        '/en/order-food/',
        '?_diet=halal',
        '#gerechten',
        'ar',
        '/ar/order-food/?_diet=halal&taal=1#gerechten',
    ],
    ['/tr/sepet/', '', '', 'nl', '/nl/winkelmandje/?taal=1'],
    ['/tr/sepet/', '', '', 'pl', '/pl/koszyk/?taal=1'],
    ['/de', '?utm_source=qr', '', 'uk', '/uk?utm_source=qr&taal=1'],
] as const)(
    'opens the same page from %s%s%s in %s',
    (pathname, search, hash, locale, wanted) => {
        expect(languageSwitchUrl({ hash, pathname, search }, locale)).toBe(
            wanted,
        );
    },
);

it.each([
    ['?taal=1', true, ''],
    ['?_diet=a,b&taal=1', true, '?_diet=a,b'],
    ['', false, ''],
    ['?taal=1&a=1', false, '?taal=1&a=1'],
    ['?hotaal=1', false, '?hotaal=1'],
])('knows a choice in "%s": %s', (search, isChoice, rest) => {
    expect(hasLanguageChoice(search)).toBe(isChoice);
    expect(withoutLanguageChoice(search)).toBe(rest);
});
