import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'Zobacz wszystkie promocje',
    badge: '{percent} zniżki',
    bag: 'Napełnij torbę aktualnymi promocjami',
    coming: 'Następne kupony',
    deal: 'promocja',
    discount: 'zniżki',
    from: 'Od {date}',
    label: 'Promocje',
    left: '{days, plural, =0 {Dziś ostatni dzień.} one {Został {days} dzień.} few {Zostały {days} dni.} many {Zostało {days} dni.} other {Zostało {days} dnia.}}',
    next: 'Następna promocja',
    none: 'Teraz nie ma żadnej promocji. Zajrzyj wkrótce ponownie.',
    period: {
        day: 'Dzisiaj',
        month: 'W tym miesiącu',
        week: 'W tym tygodniu',
    },
    previous: 'Poprzednia promocja',
    rail: '{count, plural, one {Jeden kupon} =2 {Dwa kupony} =3 {Trzy kupony} few {{count} kupony} many {{count} kuponów} other {{count} kuponu}} i {amount} zniżki powitalnej',
    range: '{day}–{to}',
    rangeOfMonths: '{from} – {to}',
    see: 'Zobacz danie',
    today: 'Tylko dzisiaj.',
    until: 'Ważne do: {date}.',
    welcome: {
        applied: 'W koszyku',
        code: 'Twój kod',
        copied: 'Skopiowano',
        copy: 'Skopiuj kod',
        first: 'Pierwsze zamówienie',
        selected: 'Zaznaczono',
        tab: 'Witaj',
        table: '{amount} zniżki na pierwsze zamówienie online',
        tag: 'Pierwsza torba? {amount} zniżki',
        tear: 'Oderwij i skopiuj',
        ticket: 'Witaj! Zniżka na pierwsze zamówienie online',
        used: 'Wykorzystano',
        usedTitle: 'Twoja zniżka powitalna jest już wykorzystana',
    },
};
