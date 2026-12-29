import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            '{name}: sprawdź naszą ofertę. Zamów online i odbierz zamówienie w {shop} {town}.',
        dish: 'Zamów online w {shop} {town} i odbierz swoje jedzenie.',
        tag: 'To nasze dania z oznaczeniem „{name}”.',
        term: {
            allergen:
                'W tych daniach zarejestrowano alergen: {name}. Jeśli masz alergię, skontaktuj się z nami przed złożeniem zamówienia.',
            diet: 'Zobacz nasze dania z kategorii „{name}”. O szczególnych potrzebach żywieniowych porozmawiaj z nami przed złożeniem zamówienia.',
            ingredient:
                'Zobacz nasze dania z tym składnikiem: {name}. Sprawdź składniki i opcje każdego dania.',
        },
    },
    structured: {
        menu: 'Menu {shop}',
        parking: 'Bezpłatny parking',
        restaurant:
            '{shop} {town}: pizze, döner, burgery, kapsalony i dania z grilla halal na wynos.',
        summary:
            '{shop} {town}: pizze, burgery i kapsalony halal na wynos oraz turecki i perski supermarket ze stoiskiem mięsnym halal.',
    },
    titles: {
        missing: 'Nie znaleziono strony',
        order: '{name} na wynos {town}',
        page: 'Strona {page}',
        search: 'Wyniki wyszukiwania: „{word}”',
    },
    town: 'w {city, select, other {{city}}}',
};
