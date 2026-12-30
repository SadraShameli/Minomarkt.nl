import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'Alle Aktionen ansehen',
    badge: '{percent} Rabatt',
    bag: 'Fülle deine Tüte mit den aktuellen Aktionen',
    coming: 'Die nächsten Coupons',
    deal: 'Aktion',
    discount: 'Rabatt',
    from: 'Ab {date}',
    label: 'Aktionen',
    left: '{days, plural, =0 {Heute ist der letzte Tag.} one {Noch {days} Tag.} other {Noch {days} Tage.}}',
    next: 'Nächste Aktion',
    none: 'Gerade läuft keine Aktion. Schau bald wieder vorbei.',
    period: {
        day: 'Heute',
        month: 'Diesen Monat',
        week: 'Diese Woche',
    },
    previous: 'Vorherige Aktion',
    rail: '{count, plural, one {Ein Coupon} =2 {Zwei Coupons} =3 {Drei Coupons} other {{count} Coupons}} und {amount} Willkommensrabatt',
    range: '{day}. bis {to}',
    rangeOfMonths: '{from} bis {to}',
    see: 'Gericht ansehen',
    today: 'Nur heute.',
    until: 'Gültig bis {date}.',
    welcome: {
        applied: 'Im Warenkorb',
        code: 'Dein Code',
        copied: 'Kopiert',
        copy: 'Code kopieren',
        first: 'Erste Bestellung',
        selected: 'Ausgewählt',
        tab: 'Willkommen',
        table: '{amount} Rabatt auf deine erste Onlinebestellung',
        tag: 'Erste Tüte? Dann {amount} Rabatt',
        tear: 'Abreißen und kopieren',
        ticket: 'Willkommen! Rabatt auf deine erste Onlinebestellung',
        used: 'Eingelöst',
        usedTitle: 'Dein Willkommensrabatt ist schon eingelöst',
    },
};
