import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'Betrag',
    difference: {
        amount: 'Differenz, die du zurückbekommst',
        subject:
            'Deine Bestellung {number} bei {shop} wurde geändert: Du bekommst {amount} zurück',
        text: 'Deine Bestellung wurde geändert. Die Differenz von {amount} bekommst du zurück.',
        title: 'Du bekommst die Differenz zurück: Bestellung {number}',
    },
    failed: {
        subject:
            'Die Zahlung für deine Bestellung bei {shop} hat nicht geklappt',
        text: 'Leider hat die Zahlung für deine Bestellung nicht geklappt. Versuch es über den Button unten noch einmal.',
        title: 'Sorry, die Zahlung hat nicht geklappt',
    },
    link: {
        changed:
            'Deine Bestellung wurde geändert. Zahl die Differenz über den Link unten oder bei der Abholung:',
        changedSubject:
            'Deine Bestellung {number} bei {shop} wurde geändert: noch {amount} zu zahlen',
        changedTitle: 'Noch zu zahlen: Bestellung {number}',
        text: 'Wir haben eine Bestellung für dich angelegt. Zahl über den Link unten, wann es dir passt:',
    },
    onHold: 'Deine Bestellung ist angekommen. Wir legen los, sobald die Zahlung bestätigt ist.',
    partRefunded: {
        subject:
            'Deine Bestellung {number} bei {shop} wurde teilweise erstattet',
        text: 'Deine Bestellung wurde teilweise erstattet. Die Details findest du unten.',
        title: 'Teilweise erstattet: Bestellung {number}',
    },
    pay: 'Jetzt bezahlen',
    refunded: {
        subject: 'Deine Bestellung {number} bei {shop} wurde erstattet',
        text: 'Deine Bestellung wurde erstattet. Die Details findest du unten.',
        title: 'Bestellung erstattet: {number}',
    },
    returned: {
        subject: 'Du bekommst {amount} zurück',
        text: 'Du hast einmal zu viel bezahlt. Wir erstatten dir {amount} auf dein Konto.',
        title: 'Du bekommst Geld zurück',
    },
    unpaid: {
        stillFree:
            'Ist deine Abholzeit noch frei? <link>Bestellung doch noch bezahlen</link>',
        subject: 'Zahlung nicht geklappt, Bestellung {number} storniert',
        text: 'Weil die Zahlung nicht geklappt hat, haben wir Bestellung {number} storniert. Es wurde nichts abgebucht.',
        title: 'Deine Zahlung hat nicht geklappt',
    },
};
