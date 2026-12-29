import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            'Entdecke unsere Auswahl an Gerichten in der Kategorie „{name}“. Bestell online bei {shop} {town} und hol deine Bestellung ab.',
        dish: 'Bestell online bei {shop} {town} und hol dein Essen ab.',
        tag: 'Das sind unsere Gerichte mit dem Hinweis „{name}“.',
        term: {
            allergen:
                'Bei diesen Gerichten ist dieses Allergen eingetragen: {name}. Hast du eine Allergie? Melde dich vor dem Bestellen bei uns.',
            diet: 'Sieh dir unsere Gerichte an, die als „{name}“ eingeordnet sind. Sprich besondere Ernährungswünsche vor dem Bestellen mit uns ab.',
            ingredient:
                'Bei diesen Gerichten ist {name} als Zutat angegeben. Prüf bei jedem Gericht die Zutaten und die verfügbaren Optionen.',
        },
    },
    structured: {
        menu: 'Speisekarte von {shop}',
        parking: 'Kostenlos parken',
        restaurant:
            '{shop} {town}: Halal-Pizzen, Döner, Burger, Kapsalons und Grillteller zum Abholen.',
        summary:
            '{shop} {town}: Halal-Pizzen, Burger und Kapsalons zum Abholen sowie ein türkischer und persischer Supermarkt mit Spezialitäten und Halal-Metzger.',
    },
    titles: {
        missing: 'Seite nicht gefunden',
        order: '{name} bestellen {town}',
        page: 'Seite {page}',
        search: 'Suchergebnisse für „{word}“',
    },
    town: 'in {city, select, other {{city}}}',
};
