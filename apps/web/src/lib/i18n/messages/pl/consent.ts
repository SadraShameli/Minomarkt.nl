import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Akceptuję',
    alwaysOn: 'Zawsze włączone',
    choosePerKind: 'Wybierz rodzaje',
    chosen: 'Statystyki {statistics, select, true {włączone} other {wyłączone}}, marketing {marketing, select, true {włączony} other {wyłączony}}. Możesz to tu zawsze zmienić.',
    chosenTitle: 'Twój wybór',
    close: 'Zamknij',
    explanation:
        'Dopóki nie odmówisz, korzystamy z Google Analytics i zapisujemy, z jakiej strony trafiasz do nas przed zamówieniem. Inne statystyki i marketing ruszają dopiero po Twojej zgodzie, z wyjątkiem pomiaru Cloudflare bez plików cookie. Zawsze możesz to zmienić.',
    kinds: {
        functional: {
            text: 'Potrzebne do działania strony, na przykład koszyka.',
            title: 'Niezbędne',
        },
        marketing: {
            text: 'Tworzy profil reklamowy, także na innych stronach, pokazuje Mapy Google i pozwala Google poprosić o opinię po zamówieniu. Rusza dopiero po Twojej zgodzie.',
            title: 'Marketing',
        },
        statistics: {
            text: 'Dopóki nie odmówisz, korzystamy z Google Analytics i zapisujemy, z jakiej strony trafiasz do nas przed zamówieniem. Clarity, pomiary Algolia i nagrania Sentry ruszają dopiero po Twojej zgodzie.',
            title: 'Statystyki',
        },
    },
    next: 'Dalej',
    off: 'Wył.',
    on: 'Wł.',
    open: 'Zarządzaj zgodami',
    policy: 'Polityka plików cookie',
    previous: 'Wstecz',
    progress: '{card} z {cards}',
    refuse: 'Odmawiam',
    save: 'Zapisz wybór',
    saved: 'Wybór zapisany. Statystyki {statistics, select, true {włączone} other {wyłączone}}, marketing {marketing, select, true {włączony} other {wyłączony}}. Zawsze możesz to zmienić w polityce plików cookie.',
    switchSaved: 'Zapisano',
    title: 'Używamy plików cookie',
    withoutScripts: 'Bez JavaScriptu nie można tu dokonać wyboru.',
};
