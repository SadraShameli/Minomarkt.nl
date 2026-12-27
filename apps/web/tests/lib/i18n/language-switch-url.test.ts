import { expect, it } from 'vitest';

import { languageSwitchUrl } from '~/lib/i18n/language-switch-url';

it.each([
    ['/cart/', '', '', 'en', '/en/cart/'],
    [
        '/en/producten/',
        '?_diet=halal',
        '#gerechten',
        'ar',
        '/ar/producten/?_diet=halal#gerechten',
    ],
    ['/tr/cart/', '', '', 'nl', '/nl/cart/'],
    ['/de', '?s=kip', '', 'uk', '/uk?s=kip'],
] as const)(
    'opens the same page from %s%s%s in %s',
    (pathname, search, hash, locale, wanted) => {
        expect(languageSwitchUrl({ hash, pathname, search }, locale)).toBe(
            wanted,
        );
    },
);
