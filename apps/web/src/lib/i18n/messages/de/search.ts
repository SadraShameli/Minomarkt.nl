import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'Suchen',
    all: 'Alle',
    allResults: 'Alle Ergebnisse ansehen',
    categories: 'Kategorien',
    chooseDish: 'Wähle ein Gericht oder eine Kategorie',
    clear: 'Löschen',
    count: '{count, plural, one {{count} Ergebnis} other {{count} Ergebnisse}}',
    countFor:
        '{count, plural, one {{count} Ergebnis} other {{count} Ergebnisse}} für „{word}“',
    failed:
        'Die Suche klappt gerade nicht. Versuch es gleich noch einmal oder wähle ein Gericht aus dem Menü.',
    favourites: 'Beliebt',
    findDish: 'Gericht suchen',
    groups: {
        articles: 'Ratgeber',
        bundles: 'Pakete',
        pages: 'Seiten',
        products: 'Gerichte',
    },
    kind: 'Art',
    noAnswerFor: 'Keine Antwort für „{word}“',
    noDishes:
        'Keine Gerichte gefunden. Versuch ein anderes Wort, zum Beispiel Döner oder Pizza.',
    noneFor: 'Keine Ergebnisse für „{word}“',
    noResults:
        'Keine Ergebnisse. Versuch ein anderes Wort, zum Beispiel Döner oder Pizza.',
    notAnswered: {
        text: 'Versuch es gleich noch einmal oder wähle unten ein Gericht oder eine Kategorie.',
        title: 'Die Suche klappt gerade nicht',
    },
    onSite: 'Auf der Seite suchen',
    otherWord: 'Versuch ein anderes Suchwort',
    pager: 'Seiten: {title}',
    start: 'Wonach suchst du?',
    suggestions: 'Suchvorschläge',
    tryWord: 'Probier ein Suchwort',
    words: {
        baklava: 'Baklava',
        burger: 'Burger',
        catering: 'Catering',
        kapsalon: 'kapsalon',
        pizza: 'Pizza',
        salad: 'Salat',
        sandwich: 'Brötchen',
        turkishPizza: 'türkische Pizza',
    },
};
