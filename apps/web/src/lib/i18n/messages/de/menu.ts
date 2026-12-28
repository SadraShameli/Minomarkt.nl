import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther:
            'Versuch es mit weniger Filtern oder einer anderen Kategorie.',
        filter: 'Wähl einen anderen Filter.',
        word: 'Versuch es mit einem anderen Wort.',
        wordOrClear: 'Versuch es mit einem anderen Wort oder lösch die Filter.',
        wordOrFewer: 'Versuch es mit einem anderen Wort oder weniger Filtern.',
    },
    card: {
        about: 'über {category}',
        failed: 'Die Suche klappt gerade nicht. Versuch es gleich noch einmal.',
        less: 'Weniger lesen',
        more: 'Mehr lesen',
        only: 'Nur anzeigen',
        orderDish: '{dish} bestellen',
        sections: 'Abschnitte der Speisekarte',
        unavailable: 'Zurzeit nicht verfügbar',
        whole: 'Ganze Karte',
        withExtra: 'Mit {extra}',
        wordExample:
            'Versuch es mit einem anderen Wort, zum Beispiel Döner oder Pizza.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, one {{count} Zutat zeigen} other {Alle {count} Zutaten zeigen}}',
        allPizzas: 'Alle Pizzen',
        bar: 'Kategorie, Filter und Suche',
        both: 'Beide',
        categories: 'Kategorien',
        category: 'Kategorie',
        chosen: 'ausgewählt',
        closeSearch: 'Suche schließen',
        dishes: 'Gerichte',
        everything: 'Alles',
        failed: {
            text: 'Versuch es gleich noch einmal oder wähl eine Kategorie.',
            title: 'Die Suche klappt gerade nicht',
        },
        fewerIngredients: 'Weniger Zutaten zeigen',
        filters: 'Filter',
        ingredients: 'Zutaten',
        pages: 'Seiten mit Gerichten',
        pizzas: 'Pizzen',
        preference: 'Vorliebe',
        removeFilter: 'Filter {filter} entfernen',
        search: 'Gericht suchen',
        several:
            '{count, plural, one {{count} Kategorie} other {{count} Kategorien}}',
        show: '{results} zeigen',
        showResults: 'Ergebnisse zeigen',
        side: 'Suchen und auswählen',
        toCart: 'Zum Warenkorb',
    },
    headings: {
        allergen: 'Gerichte mit eingetragenem Allergen: {name}',
        category: '{name} bestellen',
        ingredient: 'Gerichte mit {name}',
    },
    looking: 'Worauf hast du Lust?',
    noDishes: 'Keine Gerichte gefunden',
    orderPage: 'Essen bestellen',
    packages: {
        compose: 'Stell dein Paket zusammen',
        none: 'Keine Pakete gefunden',
        pages: 'Seiten mit Paketen',
        search: 'Paket suchen',
        snacks: 'Pommes und Snacks',
    },
};
