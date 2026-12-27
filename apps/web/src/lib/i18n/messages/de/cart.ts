import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: '{count, plural, one {{count} Artikel} other {{count} Artikel}} wieder hinzugefügt.',
        apart: 'Die Artikel aus {name} liegen einzeln im Warenkorb, ohne Paketrabatt.',
        notAdded: '{name} wurde nicht hinzugefügt.',
        notAsPackage: '{name} lässt sich nicht als Paket hinzufügen.',
        nothing:
            'Aus dieser Bestellung konnte leider nichts wieder hinzugefügt werden.',
        notPossible: 'Diese Bestellung ließ sich nicht wiederholen.',
        seeDish: '{name} ansehen',
        seePackage: 'Paket ansehen',
        skipped:
            'Einige Artikel gibt es gerade nicht, wir haben sie weggelassen: {names}',
    },
    amounts: {
        coupon: 'Rabattcode {code}',
        couponFor:
            'Rabattcode {code} für {pieces, plural, one {{pieces} Artikel} other {{pieces} Artikel}}',
        deposit: 'Pfand',
        depositInside: 'davon Pfand',
        points: 'Mino Punkte',
        subtotal: 'Zwischensumme',
        total: 'Gesamt',
    },
    count: '<number>{count}</number> {count, plural, one {Artikel} other {Artikel}}',
    coupon: {
        apply: 'Einlösen',
        label: 'Rabattcode',
        missing: 'Gib einen Rabattcode ein.',
    },
    dish: 'Gericht',
    empty: {
        button: 'Essen bestellen',
        text: 'Such dir etwas Leckeres aus.',
    },
    extras: 'Passt gut dazu',
    favourites: 'Beliebte Gerichte',
    goOn: 'Weiter stöbern',
    line: {
        amount: 'Anzahl für {name}',
        change: 'Ändern',
        changeName: 'Ändern: {name}',
        pickupOn: 'Abholung am {day}',
        pieces: 'Anzahl: {pieces}',
        remove: '{name} entfernen',
        removePackage: 'Paket {name} entfernen',
        saving: 'Du sparst <amount>{amount}</amount>',
    },
    notices: {
        points: 'Dein Stand an Mino Punkten hat sich geändert. Prüf deinen Rabatt.',
        unpaid: 'Diese Bestellung ist noch nicht bezahlt.',
    },
    overview: {
        checkOut: 'Zur Kasse',
        firstPickup: 'Nächste Abholzeit: {day} · {time}',
        noServiceCosts: 'Keine Servicegebühr bei Abholung',
        noTimes: 'Keine Zeiten verfügbar. <link>Melde dich bei uns.</link>',
        title: 'Übersicht',
    },
    packages: 'Entdecke unsere Pakete',
    period: {
        both: '{days, plural, one {{days} Tag} other {{days} Tage}}, mit Konto {accountDays, plural, one {{accountDays} Tag} other {{accountDays} Tage}}',
        same: '{days, plural, one {{days} Tag} other {{days} Tage}}',
    },
    placed: 'Bestellung ansehen',
    points: {
        guest: 'Mit einem Konto sammelst du bei jeder Bestellung Mino Punkte.',
        guestEarns:
            'Mit einem Konto sammelst du bei dieser Bestellung <points>{earned}</points> {earned, plural, one {Mino Punkt} other {Mino Punkte}} (<amount>{amount}</amount>).',
        memberEarns:
            'Mit dieser Bestellung sammelst du <points>{earned}</points> {earned, plural, one {Mino Punkt} other {Mino Punkte}} (<amount>{amount}</amount>).',
        needed: 'Noch <points>{needed}</points> {needed, plural, one {Punkt} other {Punkte}} bis <amount>{amount}</amount> Rabatt',
        progress: 'Fortschritt bis zu deinem Rabatt mit Mino Punkten',
        progressValue:
            '{balance} von {goal} {goal, plural, one {Punkt} other {Punkten}}',
        signIn: 'Anmelden oder Konto erstellen',
        spend: 'Punkte einlösen',
        spendable:
            'Du hast {balance} {balance, plural, one {Mino Punkt} other {Mino Punkte}}. Lös {balance, plural, one {ihn} other {sie}} für <amount>{amount}</amount> Rabatt ein.',
    },
    retry: 'Versuch es noch einmal',
    updated:
        'Warenkorb aktualisiert: {count, plural, one {{count} Artikel} other {{count} Artikel}}, Gesamt {total}',
    welcome: {
        applied: 'Der Willkommensrabatt ist schon in deinem Warenkorb.',
        available: 'Wird im Warenkorb automatisch abgezogen.',
        conditions: {
            first: 'Gilt für deine erste Online-Bestellung bei Mino.',
            last: 'Nur bei Online-Bestellung mit Abholung, nicht mit anderen Rabattcodes kombinierbar.',
            minimum: 'Ab einem Bestellwert von {amount}.',
            until: 'Gültig bis einschließlich {date}.',
        },
        copied: 'Kopiert',
        copy: 'Kopieren',
        discount: 'Rabatt',
        label: '{amount} Rabatt',
        orCode: 'Oder nutze den Code',
        order: 'Gerichte auswählen',
        selected: 'Markiert',
        title: 'Willkommen bei Mino',
        toCart: 'Warenkorb ansehen',
        used: 'Den Willkommensrabatt gibt es nur für deine erste Online-Bestellung.',
    },
};
