import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name}: замовте онлайн у {shop} {town} і заберіть самостійно.',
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
        summary:
            '{shop} {town}: піца, бургери та капсалони халяль на виніс, а також турецький і перський супермаркет із халяльним м’ясником.',
    },
    titles: {
        missing: 'Сторінку не знайдено',
        order: '{name}: замовити {town}',
        page: 'Сторінка {page}',
        search: 'Результати пошуку: «{word}»',
    },
    town: 'в {city, select, Alkmaar {Алкмарі} other {{city}}}',
};
