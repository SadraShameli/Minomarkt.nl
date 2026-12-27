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
        'Mir ist klar, dass ich meine Bestellung selbst abhole. Wir liefern nicht. Mit deiner Bestellung stimmst du unserer <link>Datenschutzerklärung</link> zu.',
    details: {
        addresses: 'Wähl eine gespeicherte Adresse',
        confirmation: 'Deine Bestätigung geht an <email>{email}</email>.',
        firstName: 'Vorname',
        lastName: 'Nachname',
        news: 'Nachrichten zu deiner Bestellung gehen an <email>{email}</email>.',
        otherAddress: 'Andere Adresse',
        title: 'Deine Daten',
    },
    empty: 'Leg zuerst etwas in den Warenkorb, dann kannst du bestellen.',
    noAnswer: {
        cash: 'Etwas ist schiefgelaufen. Versuch es noch einmal. Unsicher, ob deine Bestellung da ist? Ruf uns kurz an.',
        online: 'Etwas ist schiefgelaufen. Schau erst nach, ob schon Geld abgebucht wurde, bevor du noch einmal bestellst.',
    },
    orders: 'Zu deinen Bestellungen',
    payment: 'Zahlung',
    pickup: {
        day: 'Datum',
        full: '{time} (voll)',
        gone: 'Deine Abholzeit {time} ist nicht mehr frei. Wähl eine andere.',
        note: 'Anmerkungen',
        noteExample: 'Z. B. Fett weg, grob gehackt usw.',
        noTimes:
            'Gerade gibt es keine Abholzeiten. <link>Melde dich bei uns.</link>',
        preorder:
            'In deiner Bestellung ist eine Vorbestellung. Abholen geht nur am {day}.',
        time: 'Uhrzeit',
        timeChoice: 'Uhrzeit wählen',
        title: 'Abholung',
    },
    pickupWindow:
        'An der Kasse wählst du deine Abholzeit. Zeitfenster: {slot, plural, one {{slot} Minute} other {{slot} Minuten}}, frühestens {lead, plural, one {{lead} Minute} other {{lead} Minuten}} nach der Bestellung, bis zu {days, plural, one {{days} Tag} other {{days} Tage}} im Voraus.',
    pointsGone:
        'Dein Stand an Mino Punkten hat sich gerade geändert und reicht für diesen Rabatt nicht aus. Wir haben den Rabatt entfernt. Prüf die Summe und bestell noch einmal.',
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
