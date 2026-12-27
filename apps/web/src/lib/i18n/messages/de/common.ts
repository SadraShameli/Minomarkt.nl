import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'E-Mail-Adresse',
        hide: 'Verbergen<field>: Passwort</field>',
        show: 'Anzeigen<field>: Passwort</field>',
    },
    home: 'Startseite',
    toHome: 'Zurück zur Startseite',
    views: {
        categories: 'Kategorien',
        contents: 'Inhalt',
        dishes: 'Gerichte',
        moreAbout: 'Mehr über {name}',
        nextArticles: 'Nächste Artikel',
        nextDish: 'Nächstes Gericht',
        nextPhotos: 'Nächste Fotos',
        nextReview: 'Nächste Bewertung',
        order: 'Bestellen<dish>: {dish}</dish>',
        photos: 'Fotos',
        placeOf: '{name}, {place} von {count}',
        previousArticles: 'Vorherige Artikel',
        previousDish: 'Vorheriges Gericht',
        previousPhotos: 'Vorherige Fotos',
        previousReview: 'Vorherige Bewertung',
        rateUs: 'Bewerte uns auf Google',
        slicesLeft:
            'Noch {count, plural, one {{count} Stück} other {{count} Stücke}} {dish, select, baklava {Baklava} turkish {türkische Pizza} other {Pizza}}',
        takeSlice:
            'Nimm ein Stück {dish, select, baklava {Baklava} turkish {türkische Pizza} other {Pizza}}',
    },
};
