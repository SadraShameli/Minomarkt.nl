import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'Усе',
    count: '{count, plural, one {{count} стаття} few {{count} статті} many {{count} статей} other {{count} статті}}',
    minutes: '{minutes} хв читання',
    noAnswer: 'Пошук зараз не працює. Спробуйте трохи згодом.',
    none: 'Статей не знайдено',
    otherFilter: 'Виберіть інший фільтр.',
    otherWord: 'Спробуйте інше слово.',
    otherWordOrFilter: 'Спробуйте інше слово або скиньте фільтри.',
    pager: 'Сторінки статей',
    search: 'Знайти статтю',
    topic: 'Тема',
};
