import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'Alle',
    count: '{count, plural, one {{count} Artikel} other {{count} Artikel}}',
    minutes: '{minutes} Min. Lesezeit',
    noAnswer:
        'Die Suche klappt gerade nicht. Versuch es gleich noch einmal.',
    none: 'Keine Artikel gefunden',
    otherFilter: 'Wähle einen anderen Filter.',
    otherWord: 'Versuch ein anderes Wort.',
    otherWordOrFilter: 'Versuch ein anderes Wort oder lösche die Filter.',
    pager: 'Seiten mit Artikeln',
    search: 'Artikel suchen',
    topic: 'Thema',
};
