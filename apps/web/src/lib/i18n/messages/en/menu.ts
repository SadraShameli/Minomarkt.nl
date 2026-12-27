import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther: 'Try fewer filters or look in another category.',
        filter: 'Choose another filter.',
        word: 'Try another word.',
        wordOrClear: 'Try another word or clear the filters.',
        wordOrFewer: 'Try another word or fewer filters.',
    },
    card: {
        about: 'about {category}',
        failed: 'Search isn’t working right now. Please try again in a moment.',
        less: 'Read less',
        more: 'Read more',
        only: 'Show only',
        orderDish: 'Order {dish}',
        sections: 'Menu sections',
        unavailable: 'Not available right now',
        whole: 'Full menu',
        withExtra: 'With {extra}',
        wordExample: 'Try another word, like döner or pizza.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, one {Show {count} ingredient} other {Show all {count} ingredients}}',
        allPizzas: 'All pizzas',
        bar: 'Category, filters and search',
        both: 'Both',
        categories: 'Categories',
        category: 'Category',
        chosen: 'selected',
        closeSearch: 'Close search',
        dishes: 'Dishes',
        everything: 'Everything',
        failed: {
            text: 'Try again in a moment, or choose a category.',
            title: 'Search isn’t working right now',
        },
        fewerIngredients: 'Show fewer ingredients',
        filters: 'Filters',
        ingredients: 'Ingredients',
        pages: 'Pages with dishes',
        pizzas: 'Pizzas',
        preference: 'Preference',
        removeFilter: 'Remove filter {filter}',
        search: 'Find a dish',
        several:
            '{count, plural, one {{count} category} other {{count} categories}}',
        show: 'Show {results}',
        showResults: 'Show results',
        side: 'Search and choose',
        toCart: 'View cart',
    },
    headings: {
        allergen: 'Dishes with registered allergen: {name}',
        category: 'Order {name}',
        ingredient: 'Dishes with {name}',
    },
    looking: 'What are you looking for?',
    noDishes: 'No dishes found',
    orderPage: 'Order food',
    packages: {
        compose: 'Build your meal deal',
        none: 'No meal deals found',
        pages: 'Pages with meal deals',
        search: 'Find a meal deal',
        snacks: 'Fries and snacks',
    },
};
