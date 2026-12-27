import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'Konto',
    bar: {
        label: 'Bestellen',
        order: 'Online bestellen',
    },
    cart: 'Warenkorb',
    cartCount: '{count, plural, one {{count} Artikel} other {{count} Artikel}}',
    close: 'Schließen',
    contact: 'Kontakt',
    footer: {
        follow: 'Folge uns',
        navigation: 'Menü am Seitenende',
        partners: 'Paketshop',
        route: 'Route planen',
        visit: 'Besuch uns',
    },
    home: '{shop}, zur Startseite',
    language: {
        current: 'Sprache: {language}',
        title: 'Sprache',
    },
    menu: 'Menü',
    navigation: 'Hauptmenü',
    search: 'Suchen',
    seeAll: 'Alles ansehen',
    signIn: 'Anmelden',
    skip: 'Zum Inhalt',
};
