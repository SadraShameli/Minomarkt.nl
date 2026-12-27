import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'Adres e-mail',
        hide: 'Ukryj<field> hasło</field>',
        show: 'Pokaż<field> hasło</field>',
    },
    home: 'Strona główna',
    toHome: 'Wróć na stronę główną',
    views: {
        categories: 'Kategorie',
        contents: 'Spis treści',
        dishes: 'Dania',
        moreAbout: 'Więcej: {name}',
        nextArticles: 'Następne artykuły',
        nextDish: 'Następne danie',
        nextPhotos: 'Następne zdjęcia',
        nextReview: 'Następna opinia',
        order: 'Zamów<dish>: {dish}</dish>',
        photos: 'Zdjęcia',
        placeOf: '{name}, {place} z {count}',
        previousArticles: 'Poprzednie artykuły',
        previousDish: 'Poprzednie danie',
        previousPhotos: 'Poprzednie zdjęcia',
        previousReview: 'Poprzednia opinia',
        rateUs: 'Oceń nas w Google',
        slicesLeft:
            'Zostało: {count, plural, one {{count} kawałek} few {{count} kawałki} many {{count} kawałków} other {{count} kawałka}} {dish, select, baklava {baklawy} turkish {tureckiej pizzy} other {pizzy}}',
        takeSlice:
            'Weź kawałek {dish, select, baklava {baklawy} turkish {tureckiej pizzy} other {pizzy}}',
    },
};
