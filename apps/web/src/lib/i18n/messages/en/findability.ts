import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            'Browse our selection of {name}. Order online and pick up your order at {shop} {town}.',
        dish: 'Order online at {shop} {town} and pick up your food.',
        tag: 'These are our dishes marked “{name}”.',
        term: {
            allergen:
                'We list {name} as an allergen for these dishes. If you have an allergy, please contact us before you order.',
            diet: 'See our dishes listed as “{name}”. Please talk to us about special dietary needs before you order.',
            ingredient:
                'See which dishes list {name} as an ingredient. Check the ingredients and available options for each dish.',
        },
    },
    structured: {
        menu: 'Menu of {shop}',
        parking: 'Free parking',
        restaurant:
            '{shop} {town}: halal pizzas, döner, burgers, kapsalons and grill plates to take away.',
        summary:
            '{shop} {town}: halal pizzas, burgers and kapsalons to take away, and a Turkish and Persian supermarket and speciality grocery shop with a halal butcher.',
    },
    titles: {
        missing: 'Page not found',
        order: '{name} takeaway {town}',
        page: 'Page {page}',
        search: 'Search results for “{word}”',
    },
    town: 'in {city, select, other {{city}}}',
};
