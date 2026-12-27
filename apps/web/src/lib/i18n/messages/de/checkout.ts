import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Es ist noch nichts bestellt. Passt das so?',
        gone: 'Entfällt',
        leave: 'Zurück zur Bestellung',
        now: 'Jetzt:',
        was: 'Vorher:',
    },
    collect:
        'Mir ist klar, dass ich meine Bestellung selbst abholen muss. Wir liefern nicht. Mit deiner Bestellung stimmst du unserer <link>Datenschutzerklärung</link> zu.',
    details: {
        addresses: 'Wähl eine gespeicherte Adresse',
        confirmation: 'Deine Bestätigung geht an <strong>{email}</strong>.',
        firstName: 'Vorname',
        lastName: 'Nachname',
        news: 'Nachrichten zu deiner Bestellung gehen an <strong>{email}</strong>.',
        otherAddress: 'Andere Adresse',
        title: 'Deine Daten',
    },
    empty: 'Leg zuerst etwas in den Warenkorb, dann kannst du bestellen.',
    noAnswer: {
        cash: 'Etwas ist schiefgelaufen. Versuch es noch einmal. Bist du unsicher, ob deine Bestellung bei uns eingegangen ist? Ruf uns kurz an.',
        online: 'Etwas ist schiefgelaufen. Schau erst nach, ob schon Geld abgebucht wurde, bevor du noch einmal bestellst.',
    },
    orders: 'Zu deinen Bestellungen',
    payment: 'Zahlung',
    pickup: {
        day: 'Datum',
        full: '{time} (voll)',
        gone: 'Deine Abholzeit {time} ist nicht mehr frei. Wähl eine andere.',
        note: 'Anmerkungen',
        noteExample: 'Z. B. überschüssiges Fett entfernen, grob hacken',
        noTimes:
            'Gerade gibt es keine Abholzeiten. <link>Melde dich bei uns.</link>',
        preorder:
            'In deiner Bestellung ist eine Vorbestellung. Abholen geht nur am {day}.',
        time: 'Uhrzeit',
        timeChoice: 'Uhrzeit wählen',
        title: 'Abholung',
    },
    steps: {
        details: 'Daten',
        filled: 'ausgefüllt',
        label: 'Schritte',
        pickup: 'Abholung',
    },
    summary: {
        change: 'Warenkorb ändern',
        hide: 'Artikel ausblenden',
        show: 'Artikel anzeigen',
        title: 'Deine Bestellung',
    },
    testOrder: {
        button: 'Zu den Gerichten',
        text: 'Du kannst jetzt eine Testbestellung aufgeben.',
        title: 'Testbestellung',
    },
    title: 'Zur Kasse',
};
