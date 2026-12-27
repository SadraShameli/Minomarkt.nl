import { expect, it } from 'vitest';

import { languageSwitchUrl } from '~/lib/i18n/language-switch-url';

it.each([
    ['/winkelmandje/', '', '', 'en', '/en/cart/'],
    [
        '/en/order-food/',
        '?_diet=halal',
        '#gerechten',
        'ar',
        '/ar/order-food/?_diet=halal#gerechten',
    ],
    ['/tr/sepet/', '', '', 'nl', '/nl/winkelmandje/'],
    ['/tr/sepet/', '', '', 'pl', '/pl/koszyk/'],
    ['/de', '?s=kip', '', 'uk', '/uk?s=kip'],
] as const)(
    'opens the same page from %s%s%s in %s',
    (pathname, search, hash, locale, wanted) => {
        expect(languageSwitchUrl({ hash, pathname, search }, locale)).toBe(
            wanted,
        );
    },
);
