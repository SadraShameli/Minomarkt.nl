import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'Wszystko',
    count: '{count, plural, one {{count} artykuł} few {{count} artykuły} many {{count} artykułów} other {{count} artykułu}}',
    minutes: '{minutes} min czytania',
    noAnswer: 'Wyszukiwanie chwilowo nie działa. Spróbuj za moment.',
    none: 'Nie znaleziono artykułów',
    otherFilter: 'Wybierz inny filtr.',
    otherWord: 'Spróbuj innego słowa.',
    otherWordOrFilter: 'Spróbuj innego słowa albo wyczyść filtry.',
    pager: 'Strony z artykułami',
    search: 'Szukaj artykułu',
    topic: 'Temat',
};
