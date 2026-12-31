import type { Translated } from '@minomarkt/shared/translated';

import type { order as source } from '~/lib/i18n/messages/nl/order';

export const order: Translated<typeof source> = {
    actions: {
        again: 'Noch mal bestellen',
        cancel: 'Bestellung stornieren',
        cashOrOther: 'Bar oder anders zahlen',
        change: 'Bestellung ändern',
        contact: 'Kontakt',
        continuePaying: 'Weiter zur Zahlung',
        keepShopping: 'Weiter stöbern',
        myOrders: 'Meine Bestellungen ansehen',
        otherWay: 'Andere Zahlungsart',
        payAgain: 'Zahlung erneut versuchen',
        payDifference: 'Jetzt bezahlen',
        payOnline: 'Jetzt online bezahlen',
        refresh: 'Seite neu laden',
        review: 'Bewerte uns auf Google',
        signIn: 'Anmelden oder Konto erstellen',
        tryAgain: 'Noch mal versuchen',
    },
    cards: {
        collector: 'Wer holt ab?',
        keepLink: 'Speichere deinen Link',
        note: 'Anmerkungen',
        onward: 'Noch etwas Leckeres?',
        onwardText:
            'Sieh dir deine Bestellungen an oder schau, was wir noch machen.',
        onwardTextGuest: 'Schau, was wir noch für dich machen.',
        order: 'Deine Bestellung',
        parking: 'Parken ist hier kostenlos: {place}.',
    },
    extras: {
        chargeback:
            'Deine Bank hat deine Zahlung zurückgeholt. Ruf uns an: {phone}.',
        difference:
            '{difference}. Du kannst das auch bei der Abholung bezahlen.',
        differenceAmount: 'Noch zu zahlen: {amount}',
        onlineFailed:
            'Die Online-Zahlung hat nicht geklappt. Zahl {amount} bei der Abholung oder versuch es noch mal.',
        onlineOpen:
            'Deine Online-Zahlung läuft noch. Klappt sie nicht, zahlst du bei der Abholung.',
        paidTwice:
            'Du hast {amount} zu viel bezahlt. Wir haben dir den Betrag erstattet.',
        paidTwiceStillOwed:
            'Du hast {amount} zu viel bezahlt. Du bekommst es noch von uns zurück.',
        pointsEarned:
            'Du hast mit dieser Bestellung {count, plural, one {{count} Mino Punkt} other {{count} Mino Punkte}} gesammelt.',
        pointsExpected:
            'Du sammelst {count, plural, one {{count} Mino Punkt} other {{count} Mino Punkte}}, sobald diese Bestellung abgeholt ist.',
        pointsGivenBack:
            '{count, plural, one {{count} eingelöster Mino Punkt wurde dir gutgeschrieben.} other {{count} eingelöste Mino Punkte wurden dir gutgeschrieben.}}',
        pointsInvitation:
            'Mit einem Konto sammelst du bei jeder Bestellung Mino Punkte.',
        pointsTakenOff:
            '{count, plural, one {{count} gesammelter Mino Punkt aus dieser Bestellung wurde wieder abgezogen.} other {{count} gesammelte Mino Punkte aus dieser Bestellung wurden wieder abgezogen.}}',
        timeChanged: 'Deine Abholzeit hat sich geändert.',
    },
    facts: {
        chosenMoment: 'Gewählte Abholzeit',
        moment: 'Abholzeit',
        number: 'Bestellung',
        placedAt: 'Bestellt am',
    },
    hidden: {
        noAccess:
            'Nutz den ursprünglichen Link aus deiner Bestellbestätigung. Hast du ihn nicht? Melde dich bei uns und halte deine Bestellnummer bereit.',
        outOfReach:
            'Wir können deine Bestellung gerade nicht zeigen. Versuch es in ein paar Minuten noch mal. Deine Bestellung bleibt bestehen.',
        title: 'Bestellung nicht sichtbar',
    },
    keep: {
        copied: 'Kopiert',
        copy: 'Link kopieren',
        selected: 'Ausgewählt',
        text: 'Du bekommst keine Bestätigung von uns. Über diesen Link siehst du immer, wie es um deine Bestellung steht. Bewahr ihn gut auf und teil ihn nicht: Wer den Link hat, sieht deine Bestellung. Ändert sich etwas, sagen wir dir Bescheid.',
    },
    pay: {
        button: {
            cash: 'Bestellen und bei Abholung zahlen',
            confirm: 'Bestellung bestätigen',
            free: 'Bestellung abschicken',
            now: 'Jetzt bezahlen',
            online: 'Zahlungspflichtig bestellen',
        },
        card: {
            check: 'Prüf deine Kartendaten und versuch es noch mal.',
            checkField: 'Prüf dieses Feld.',
            code: 'CVC/CVV',
            expiry: 'Gültig bis (MM / JJ)',
            holder: 'Name auf der Karte',
            notPossible:
                'Kartenzahlung klappt gerade nicht. Wähl eine andere Zahlungsart.',
            number: 'Kartennummer',
            safe: 'Sicher bezahlen über Mollie',
        },
        choice: 'Zahlungsart',
        needsScripts:
            'Zum Bezahlen braucht diese Seite JavaScript. Schalt es ein oder ruf uns an: {phone}.',
        none: 'Gerade ist keine Zahlungsart verfügbar. Melde dich bei uns oder versuch es später noch mal.',
        privacy:
            'Wenn du fortfährst, stimmst du unserer <link>Datenschutzerklärung</link> zu.',
        recovery: 'Die Zahlung öffnet sich nicht? Bestellung ansehen',
        sentence: {
            applepay: 'mit Apple Pay',
            bancontact: 'mit Bancontact',
            cash: 'bar bei der Abholung',
            creditcard: 'mit Karte',
            googlepay: 'mit Google Pay',
            ideal: 'mit iDEAL oder Wero',
            paypal: 'mit PayPal',
        },
        title: 'Zahlung abschließen',
        total: 'Gesamt inkl. MwSt.',
        unsure: 'Etwas ist schiefgelaufen. Schau erst, ob schon Geld abgebucht wurde, bevor du noch mal bezahlst.',
        ways: {
            card: 'Karte',
            cash: 'Bar bei Abholung',
        },
    },
    press: {
        bankChecks:
            'Deine Zahlung wird noch geprüft. Warte kurz oder storniere zuerst.',
        changed:
            'Deine vorige Bestellung wurde storniert. Geh noch mal zur Kasse, um zu bestellen.',
    },
    questions: {
        cancel: {
            text: 'Wir bereiten deine Bestellung dann nicht zu und deine Abholzeit wird frei.',
            title: 'Bestellung stornieren?',
            yes: 'Bestellung stornieren',
        },
    },
    receipts: {
        invoice: 'Rechnung ansehen',
        newTab: '(PDF, öffnet in einem neuen Tab)',
        receipt: 'Beleg ansehen',
        refund: 'Erstattungsbeleg ansehen',
    },
    refunds: {
        difference: 'Erstattete Differenz nach einer Änderung',
        differenceOnItsWay: 'Differenz nach einer Änderung, unterwegs zu dir',
        done: 'Erstattet',
        left: 'Gesamt nach Erstattung',
        onItsWay: 'Erstattung unterwegs',
        owed: 'Das bekommst du noch zurück',
        removed: '{name} (aus der Bestellung genommen)',
    },
    steps: {
        done: 'Fertig',
        label: 'Status deiner Bestellung',
        pickedUp: 'Abgeholt',
        preparing: 'In Zubereitung',
        ready: 'Abholbereit',
        received: 'Eingegangen',
    },
    texts: {
        bankChecks:
            'Deine Abholzeit ist vorbei und deine Zahlung ist nicht bestätigt. Wurde Geld abgebucht? Ruf uns an: {phone}. Wenn nicht, bestell einfach noch mal.',
        beingMade:
            'Wir bereiten deine Zahlung vor. Das dauert ein paar Sekunden.',
        cancelled:
            'Diese Bestellung wird nicht zubereitet. Mit einem Klick kannst du dasselbe noch mal bestellen.',
        cancelRequested:
            'Diese Bestellung wird nicht zubereitet. Wir kümmern uns um die Erstattung. Fragen? Ruf uns an: {phone}.',
        confirmedByMail: 'Du bekommst eine Bestätigung per E-Mail.',
        confirmedBySms: 'Du bekommst eine SMS mit einem Link zu dieser Seite.',
        failed: 'Deine Bestellung ist noch nicht bezahlt und wird nicht zubereitet.',
        goneCoupon:
            'Bezahlen geht nicht: Dein Rabattcode ist nicht mehr verfügbar. Bestell bitte noch mal.',
        goneDish:
            'Bezahlen geht nicht: Ein Gericht ist nicht mehr verfügbar. Bestell bitte noch mal.',
        gonePoints:
            'Bezahlen geht nicht: Deine Punkte sind nicht mehr verfügbar. Bestell bitte noch mal.',
        held: 'Wir halten deine Abholzeit bis {time} frei.',
        justPaid: 'Gerade bezahlt? Dann warte kurz.',
        moneyBack: 'Der Betrag dieser Bestellung wurde erstattet.',
        moneyOnItsWay:
            'Diese Bestellung wird nicht zubereitet. Du bekommst {amount} zurück. Das Geld ist meist in ein paar Werktagen auf deinem Konto.',
        notConfirmed:
            'Du bekommst keine Bestätigung. Diese Seite ist dein Nachweis, also speicher den Link.',
        notPickedUp:
            'Du hast diese Bestellung nicht abgeholt. Ruf uns an, wenn du Fragen hast: {phone}.',
        notStarted:
            'Die Zahlung konnte nicht gestartet werden. Versuch es noch mal oder wähl eine andere Zahlungsart. Klappt es weiterhin nicht, melde dich bei uns.',
        open: 'Sobald deine Zahlung da ist, bestätigen wir deine Bestellung auf dieser Seite.',
        openByMail:
            'Sobald deine Zahlung da ist, schicken wir dir eine Bestätigung per E-Mail. Das dauert meist weniger als eine Minute.',
        paidAfterTime:
            'Deine Zahlung ist da, aber deine Abholzeit war schon vorbei. Ruf uns an, dann finden wir eine neue Zeit: {phone}.',
        paidWhenFull:
            'Deine Zahlung ist da, aber deine Abholzeit war inzwischen ausgebucht. Wir rufen dich an und finden eine andere. Möchtest du lieber dein Geld zurück? Ruf uns an: {phone}.',
        payAtPickup: 'Du zahlst {amount}, wenn du deine Bestellung abholst.',
        payCash: 'Du kannst bar bei der Abholung zahlen.',
        payOn: 'Du kannst die Zahlung jetzt fortsetzen.',
        payOnOrCash:
            'Zahle jetzt weiter oder wähle Barzahlung bei der Abholung.',
        pickedUp: 'Guten Appetit!',
        preparing: 'Wir bereiten deine Bestellung gerade zu.',
        ready: 'Gute Nachricht: Deine Bestellung ist abholbereit. Wir freuen uns auf dich!',
        received: 'Wir haben deine Bestellung erhalten und legen los.',
        refundFailed:
            'Die Erstattung hat noch nicht geklappt. Wir kümmern uns darum. Fragen? Ruf uns an: {phone}.',
        stillFree: 'Deine Abholzeit ist nicht mehr reserviert, aber noch frei.',
        timeGone:
            'Bezahlen geht nicht: Deine Abholzeit ist nicht verfügbar. Bestell noch mal und wähl eine neue Zeit. Schon bezahlt? Ruf uns zuerst an: {phone}.',
        timeOver:
            'Bezahlen geht nicht: Deine Abholzeit ist vorbei. Bestell noch mal und wähl eine neue Zeit. Schon bezahlt? Ruf uns zuerst an: {phone}.',
    },
    titles: {
        cancelled: 'Bestellung storniert',
        cancelling: 'Wir stornieren deine Bestellung',
        failed: 'Zahlung hat nicht geklappt',
        moneyBack: 'Bestellung erstattet',
        notConfirmed: 'Zahlung nicht bestätigt',
        notPaid: 'Nicht bezahlt',
        notPickedUp: 'Nicht abgeholt',
        open: 'Zahlung noch nicht erhalten',
        paymentReceived: 'Zahlung erhalten',
        pickedUp: 'Abgeholt',
        placed: 'Bestellung aufgegeben!',
        ready: 'Abholbereit',
        waiting: 'Wir warten auf deine Zahlung',
    },
};
