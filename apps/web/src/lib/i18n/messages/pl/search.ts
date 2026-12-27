import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'Szukaj',
    all: 'Wszystko',
    allResults: 'Zobacz wszystkie wyniki',
    categories: 'Kategorie',
    chooseDish: 'Wybierz danie lub kategorię',
    clear: 'Wyczyść',
    count:
        '{count, plural, one {{count} wynik} few {{count} wyniki} many {{count} wyników} other {{count} wyniku}}',
    countFor:
        '{count, plural, one {{count} wynik} few {{count} wyniki} many {{count} wyników} other {{count} wyniku}} dla „{word}”',
    failed:
        'Wyszukiwanie chwilowo nie działa. Spróbuj za moment albo wybierz danie z menu.',
    favourites: 'Ulubione',
    findDish: 'Szukaj dania',
    groups: {
        articles: 'Poradnik',
        bundles: 'Zestawy',
        pages: 'Strony',
        products: 'Dania',
    },
    kind: 'Rodzaj',
    noAnswerFor: 'Brak odpowiedzi dla „{word}”',
    noDishes:
        'Nie znaleźliśmy dań. Spróbuj innego słowa, np. döner albo pizza.',
    noneFor: 'Brak wyników dla „{word}”',
    noResults: 'Brak wyników. Spróbuj innego słowa, np. döner albo pizza.',
    notAnswered: {
        text: 'Spróbuj za moment albo wybierz poniżej danie lub kategorię.',
        title: 'Wyszukiwanie chwilowo nie działa',
    },
    onSite: 'Szukaj na stronie',
    otherWord: 'Spróbuj innego hasła',
    pager: 'Strony: {title}',
    start: 'Czego szukasz?',
    suggestions: 'Podpowiedzi',
    tryWord: 'Wypróbuj hasło',
    words: {
        baklava: 'baklawa',
        burger: 'burger',
        catering: 'catering',
        kapsalon: 'kapsalon',
        pizza: 'pizza',
        salad: 'sałatka',
        sandwich: 'kanapka',
        turkishPizza: 'turecka pizza',
    },
};
