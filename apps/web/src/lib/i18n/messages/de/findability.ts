import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name}: online bestellen bei {shop} {town} und selbst abholen.',
        dish: 'Bestell online bei {shop} {town} und hol dein Essen ab.',
        tag: 'Das sind unsere Gerichte mit dem Hinweis „{name}“.',
        term: {
            allergen:
                'Bei diesen Gerichten ist dieses Allergen eingetragen: {name}. Hast du eine Allergie? Melde dich vor dem Bestellen bei uns.',
            diet: 'Sieh dir unsere Gerichte an, die als „{name}“ eingeordnet sind. Sprich besondere Ernährungswünsche vor dem Bestellen mit uns ab.',
            ingredient:
                'Sieh dir unsere Gerichte mit dieser Zutat an: {name}. Prüf bei jedem Gericht die Zutaten und Optionen.',
        },
    },
    structured: {
        menu: 'Speisekarte von {shop}',
        parking: 'Kostenlos parken',
        summary:
            '{shop} {town}: halal Pizzen, Burger und Kapsalons zum Abholen, dazu ein türkischer und persischer Supermarkt mit Halal-Metzger.',
    },
    titles: {
        missing: 'Seite nicht gefunden',
        order: '{name} bestellen {town}',
        page: 'Seite {page}',
        search: 'Suchergebnisse für „{word}“',
    },
    town: 'in {city, select, other {{city}}}',
};
