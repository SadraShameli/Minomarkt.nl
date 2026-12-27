import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'Konto',
    bar: {
        label: 'Zamawianie',
        order: 'Zamów online',
    },
    cart: 'Koszyk',
    cartCount:
        '{count, plural, one {{count} produkt} few {{count} produkty} many {{count} produktów} other {{count} produktu}}',
    close: 'Zamknij',
    contact: 'Kontakt',
    footer: {
        follow: 'Obserwuj nas',
        navigation: 'Menu na dole strony',
        partners: 'Punkt paczkowy',
        route: 'Wyznacz trasę',
        visit: 'Odwiedź nas',
    },
    home: '{shop}, strona główna',
    language: {
        current: 'Język: {language}',
        title: 'Język',
    },
    menu: 'Menu',
    navigation: 'Główne menu',
    search: 'Szukaj',
    seeAll: 'Zobacz wszystko',
    signIn: 'Zaloguj się',
    skip: 'Przejdź do treści',
};
