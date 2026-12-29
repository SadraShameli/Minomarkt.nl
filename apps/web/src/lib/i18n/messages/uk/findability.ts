import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            'Перегляньте асортимент у категорії «{name}». Замовте онлайн і заберіть замовлення в {shop} {town}.',
        dish: 'Замовте онлайн у {shop} {town} і заберіть свою їжу.',
        tag: 'Це наші страви з позначкою «{name}».',
        term: {
            allergen:
                'У цих стравах зареєстровано алерген: {name}. Якщо у вас алергія, зв’яжіться з нами перед замовленням.',
            diet: 'Перегляньте наші страви з категорії «{name}». Про особливі харчові потреби поговоріть із нами перед замовленням.',
            ingredient:
                'Перегляньте наші страви з цим інгредієнтом: {name}. Перевірте склад і варіанти кожної страви.',
        },
    },
    structured: {
        menu: 'Меню {shop}',
        parking: 'Безкоштовне паркування',
        restaurant:
            '{shop} {town}: халяльні піци, донер, бургери, капсалони та страви з гриля на самовивіз.',
        summary:
            '{shop} {town}: халяльні піци, бургери й капсалони на самовивіз, а також супермаркет і крамниця турецьких та перських продуктів із відділом халяльного м’яса.',
    },
    titles: {
        missing: 'Сторінку не знайдено',
        order: '{name}: замовити {town}',
        page: 'Сторінка {page}',
        search: 'Результати пошуку: «{word}»',
    },
    town: 'в {city, select, Alkmaar {Алкмарі} other {{city}}}',
};
