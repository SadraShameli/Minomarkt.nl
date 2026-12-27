import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'Bestellung {number} storniert',
        text: 'Deine Bestellung {number} wurde storniert. Hast du Fragen? Melde dich bei uns, wir helfen dir gern weiter.',
        title: 'Deine Bestellung wurde storniert',
    },
    cancelledShort: {
        subject: 'Deine Bestellung Nr. {number} wurde storniert',
        text: 'Kurz zur Info: Deine Bestellung {number} wurde storniert.',
        title: 'Bestellung storniert: Nr. {number}',
    },
    confirmed: {
        late: 'Bestellung {number} bezahlt, ruf uns bitte für eine neue Abholzeit an',
        lateText:
            'Deine Zahlung ist da, aber deine Abholzeit war schon vorbei. Ruf uns unter {phone} an, dann finden wir eine neue Zeit.',
        noMoment: 'noch offen',
        subject: 'Bestellung {number} ist eingegangen, Abholung: {moment}',
        text: 'Danke für deine Bestellung bei {shop}. Sie ist angekommen und wir legen los.',
    },
    details: {
        subject: 'Deine Bestellung {number} bei {shop}',
        text: 'Hier sind die Details zu deiner Bestellung vom {date}:',
        title: 'Details zu Bestellung {number}',
    },
    finished: {
        subject: 'Deine Bestellung {number} ist abgeschlossen',
        text: 'Mit deiner Bestellung ist alles erledigt.',
        title: 'Deine Bestellung ist abgeschlossen',
    },
    note: {
        subject: 'Eine Nachricht zu deiner Bestellung bei {shop}',
        text: 'Wir haben eine Nachricht zu deiner Bestellung für dich:',
        title: 'Eine Nachricht zu deiner Bestellung',
    },
    ready: {
        subject: 'Bestellung {number} ist abholbereit',
        text: 'Gute Nachricht: Deine Bestellung ist fertig und wartet auf dich.',
        title: 'Deine Bestellung ist fertig',
    },
    received: {
        subject: 'Deine Bestellung bei {shop} ist eingegangen!',
        text: 'Deine Bestellung {number} ist angekommen und wir kümmern uns jetzt darum.',
    },
    reminder: {
        subject: 'Heute {time} → Bestellung {number} abholen',
        subjectWithoutTime: 'Heute → Bestellung {number} abholen',
        text: 'Kleine Erinnerung: Heute holst du deine Bestellung ab. Wir sagen dir Bescheid, sobald sie fertig ist.',
        title: 'Erinnerung: heute abholen',
    },
    thanks: 'Danke für deine Bestellung',
    withdrawal: {
        askedOn: 'Angefragt am',
        next: 'Wir sehen uns deine Anfrage an und melden uns mit den nächsten Schritten, auch zu dem Geld, das du zurückbekommst.',
        subject: 'Deine Anfrage zu Bestellung {number} ist da',
        text: 'Wir haben deine Anfrage zum Widerruf dieser Bestellung erhalten.',
        title: 'Deine Anfrage ist angekommen',
    },
};
