import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther: 'Użyj mniej filtrów albo zajrzyj do innej kategorii.',
        filter: 'Wybierz inny filtr.',
        word: 'Spróbuj innego słowa.',
        wordOrClear: 'Spróbuj innego słowa albo wyczyść filtry.',
        wordOrFewer: 'Spróbuj innego słowa albo mniej filtrów.',
    },
    card: {
        about: 'o kategorii: {category}',
        failed: 'Wyszukiwanie teraz nie działa. Spróbuj ponownie za chwilę.',
        less: 'Czytaj mniej',
        more: 'Czytaj więcej',
        only: 'Pokaż tylko',
        orderDish: 'Zamów: {dish}',
        sections: 'Sekcje menu',
        unavailable: 'Chwilowo niedostępne',
        whole: 'Całe menu',
        withExtra: 'Dodatek: {extra}',
        wordExample: 'Spróbuj innego słowa, na przykład döner albo pizza.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, one {Pokaż {count} składnik} few {Pokaż wszystkie {count} składniki} many {Pokaż wszystkie {count} składników} other {Pokaż wszystkie {count} składnika}}',
        allPizzas: 'Wszystkie pizze',
        bar: 'Kategoria, filtry i wyszukiwanie',
        both: 'Obie',
        categories: 'Kategorie',
        category: 'Kategoria',
        chosen: 'wybrane',
        closeSearch: 'Zamknij wyszukiwanie',
        dishes: 'Dania',
        everything: 'Wszystko',
        failed: {
            text: 'Spróbuj ponownie za chwilę albo wybierz kategorię.',
            title: 'Wyszukiwanie teraz nie działa',
        },
        fewerIngredients: 'Pokaż mniej składników',
        filters: 'Filtry',
        ingredients: 'Składniki',
        pages: 'Strony z daniami',
        pizzas: 'Pizze',
        preference: 'Preferencje',
        removeFilter: 'Usuń filtr: {filter}',
        search: 'Szukaj dania',
        several:
            '{count, plural, one {{count} kategoria} few {{count} kategorie} many {{count} kategorii} other {{count} kategorii}}',
        show: 'Pokaż {results}',
        showResults: 'Pokaż wyniki',
        side: 'Szukaj i wybieraj',
        toCart: 'Zobacz koszyk',
    },
    headings: {
        allergen: 'Dania z zarejestrowanym alergenem: {name}',
        category: 'Zamów: {name}',
        ingredient: 'Dania ze składnikiem: {name}',
    },
    looking: 'Na co masz ochotę?',
    noDishes: 'Nie znaleziono dań',
    orderPage: 'Zamów jedzenie',
    packages: {
        compose: 'Skomponuj swój zestaw',
        none: 'Nie znaleziono zestawów',
        pages: 'Strony z zestawami',
        search: 'Szukaj zestawu',
        snacks: 'Frytki i przekąski',
    },
};
