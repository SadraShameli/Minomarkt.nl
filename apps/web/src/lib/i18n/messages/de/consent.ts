import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Akzeptieren',
    alwaysOn: 'Immer an',
    choosePerKind: 'Einzeln auswählen',
    chosen: 'Statistik ist {statistics, select, true {an} other {aus}}, Marketing ist {marketing, select, true {an} other {aus}}. Du kannst das hier jederzeit ändern.',
    chosenTitle: 'Deine Auswahl',
    close: 'Schließen',
    explanation: {
        afterYes:
            'Weitere Statistiken und Marketing starten erst, wenn du zustimmst.',
        anyTime:
            'Cloudflare misst sofort, aber ohne Cookies. Du kannst das jederzeit ändern.',
        untilRefused:
            'Bis du ablehnst, nutzen wir Google Analytics und erfassen, woher die Bestellungen kommen.',
    },
    kinds: {
        functional: {
            text: 'Nötig, damit die Seite funktioniert, zum Beispiel dein Warenkorb.',
            title: 'Notwendig',
        },
        marketing: {
            text: 'Erstellt ein Profil für Werbung, auch auf anderen Seiten, zeigt Google Maps und lässt Google nach deiner Bestellung um eine Bewertung bitten. Startet erst, wenn du zustimmst.',
            title: 'Marketing',
        },
        statistics: {
            text: 'Bis du ablehnst, nutzen wir Google Analytics und erfassen, woher die Bestellungen kommen. Clarity, Algolia-Messungen und Sentry-Aufnahmen starten erst, wenn du zustimmst.',
            title: 'Statistik',
        },
    },
    next: 'Weiter',
    off: 'Aus',
    on: 'An',
    open: 'Einwilligung verwalten',
    policy: 'Cookie-Richtlinie',
    previous: 'Zurück',
    progress: '{card} von {cards}',
    refuse: 'Ablehnen',
    save: 'Auswahl speichern',
    saved: 'Deine Auswahl ist gespeichert. Statistik {statistics, select, true {an} other {aus}}, Marketing {marketing, select, true {an} other {aus}}. Du kannst sie jederzeit unter Cookie-Richtlinie ändern.',
    switchSaved: 'Gespeichert',
    title: 'Wir verwenden Cookies',
    withoutScripts: 'Ohne JavaScript kannst du hier nichts auswählen.',
};
