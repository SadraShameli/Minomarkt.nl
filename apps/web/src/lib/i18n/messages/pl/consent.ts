import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Akceptuję',
    alwaysOn: 'Zawsze włączone',
    chooseFirst: 'Najpierw wybierz „Wł.” lub „Wył.”.',
    choosePerKind: 'Wybierz rodzaje',
    chosen:
        'Statystyka {statistics, select, true {włączona} other {wyłączona}}, marketing {marketing, select, true {włączony} other {wyłączony}}. Możesz to tu zawsze zmienić.',
    chosenTitle: 'Twój wybór',
    close: 'Zamknij',
    explanation:
        'Google Analytics i źródło zamówień działają, dopóki nie odmówisz. Inne statystyki i marketing ruszają dopiero po Twojej zgodzie. Zawsze możesz to zmienić.',
    kinds: {
        functional: {
            text: 'Potrzebne do działania strony, na przykład koszyka.',
            title: 'Niezbędne',
        },
        marketing: {
            text:
                'Tworzy profil reklamowy, także na innych stronach, pokazuje Mapy Google i pozwala Google poprosić o opinię po zamówieniu. Rusza dopiero po Twojej zgodzie.',
            title: 'Marketing',
        },
        statistics: {
            text:
                'Google Analytics i źródło zamówień działają, dopóki nie odmówisz. Clarity, pomiary Algolia i nagrania Sentry ruszają dopiero po Twojej zgodzie.',
            title: 'Statystyka',
        },
    },
    next: 'Dalej',
    off: 'Wył.',
    on: 'Wł.',
    open: 'Zarządzaj zgodą',
    policy: 'Polityka cookie',
    previous: 'Wstecz',
    progress: '{card} z {cards}',
    refuse: 'Odmawiam',
    save: 'Zapisz wybór',
    saved:
        'Wybór zapisany. Statystyka {statistics, select, true {włączona} other {wyłączona}}, marketing {marketing, select, true {włączony} other {wyłączony}}. Zawsze możesz to zmienić w Polityce cookie.',
    switchSaved: 'Zapisano',
    title: 'Używamy cookie',
    withoutScripts: 'Bez JavaScriptu nie można tu dokonać wyboru.',
};
