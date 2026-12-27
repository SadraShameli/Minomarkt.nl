import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'Search',
    all: 'All',
    allResults: 'See all results',
    categories: 'Categories',
    chooseDish: 'Pick a dish or category',
    clear: 'Clear',
    count: '{count, plural, one {{count} result} other {{count} results}}',
    countFor:
        '{count, plural, one {{count} result} other {{count} results}} for “{word}”',
    failed:
        'Search isn’t working right now. Try again in a moment, or pick a dish from the menu.',
    favourites: 'Favourites',
    findDish: 'Find a dish',
    groups: {
        articles: 'Food guide',
        bundles: 'Meal deals',
        pages: 'Pages',
        products: 'Dishes',
    },
    kind: 'Type',
    noAnswerFor: 'No answer for “{word}”',
    noDishes: 'No dishes found. Try another word, like döner or pizza.',
    noneFor: 'No results for “{word}”',
    noResults: 'No results found. Try another word, like döner or pizza.',
    notAnswered: {
        text: 'Try again in a moment, or pick a dish or category below.',
        title: 'Search isn’t working right now',
    },
    onSite: 'Search the site',
    otherWord: 'Try another search word',
    pager: 'Pages of {title}',
    start: 'What are you looking for?',
    suggestions: 'Search suggestions',
    tryWord: 'Try a search word',
    words: {
        baklava: 'baklava',
        burger: 'burger',
        catering: 'catering',
        kapsalon: 'kapsalon',
        pizza: 'pizza',
        salad: 'salad',
        sandwich: 'sandwich',
        turkishPizza: 'Turkish pizza',
    },
};
