import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'All',
    count: '{count, plural, one {{count} article} other {{count} articles}}',
    minutes: '{minutes} min read',
    noAnswer: 'Search isn’t working right now. Try again in a moment.',
    none: 'No articles found',
    otherFilter: 'Try another filter.',
    otherWord: 'Try another word.',
    otherWordOrFilter: 'Try another word or clear the filters.',
    pager: 'Article pages',
    search: 'Find an article',
    topic: 'Topic',
};
