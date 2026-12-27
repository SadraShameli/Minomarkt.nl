import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name}: order online at {shop} {town} and pick up your food yourself.',
        dish: 'Order online at {shop} {town} and pick up your food.',
        tag: 'These are our dishes marked “{name}”.',
        term: {
            allergen:
                'These dishes are registered with the allergen: {name}. If you have an allergy, please contact us before you order.',
            diet: 'See our dishes listed as “{name}”. Please talk to us about special dietary needs before you order.',
            ingredient:
                'See our dishes with this ingredient: {name}. Check the ingredients and options of each dish.',
        },
    },
    structured: {
        menu: 'Menu of {shop}',
        parking: 'Free parking',
        summary:
            '{shop} {town}: halal pizzas, burgers and kapsalons to take away, and a Turkish and Persian supermarket with a halal butcher.',
    },
    titles: {
        missing: 'Page not found',
        order: '{name} takeaway {town}',
        page: 'Page {page}',
        search: 'Search results for “{word}”',
    },
    town: 'in {city, select, other {{city}}}',
};
