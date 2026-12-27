import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'Електронна пошта',
        hide: 'Сховати<field> пароль</field>',
        show: 'Показати<field> пароль</field>',
    },
    home: 'Головна',
    toHome: 'Повернутися на головну',
    views: {
        categories: 'Категорії',
        contents: 'Зміст',
        dishes: 'Страви',
        moreAbout: 'Докладніше: {name}',
        nextArticles: 'Наступні статті',
        nextDish: 'Наступна страва',
        nextPhotos: 'Наступні фото',
        nextReview: 'Наступний відгук',
        order: 'Замовити<dish>: {dish}</dish>',
        photos: 'Фото',
        placeOf: '{name}, {place} з {count}',
        previousArticles: 'Попередні статті',
        previousDish: 'Попередня страва',
        previousPhotos: 'Попередні фото',
        previousReview: 'Попередній відгук',
        rateUs: 'Оцініть нас у Google',
        slicesLeft:
            'Залишилося: {count, plural, one {{count} шматок} few {{count} шматки} many {{count} шматків} other {{count} шматка}} {dish, select, baklava {пахлави} turkish {турецької піци} other {піци}}',
        takeSlice:
            'Візьміть шматок {dish, select, baklava {пахлави} turkish {турецької піци} other {піци}}',
    },
};
