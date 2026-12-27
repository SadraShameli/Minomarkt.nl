import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Diese E-Mail-Adresse gehört schon zu einem anderen Konto. Deine E-Mail-Adresse wurde nicht geändert.',
        addressInUseGoogle:
            'Es gibt schon ein Konto mit dieser E-Mail-Adresse. Melde dich mit einem Link per E-Mail an und verknüpfe anschließend unter „Meine Daten“ dein Google-Konto.',
        askLater: 'Zu viele Anfragen. Versuch es später noch einmal.',
        deadLink:
            'Dieser Link ist ungültig oder wurde schon benutzt. Fordere einen neuen an.',
        googleInUse: 'Dieses Google-Konto gehört schon zu einem anderen Konto.',
        googleUnconfirmed:
            'Google hat uns keine bestätigte E-Mail-Adresse gegeben.',
        messageOff:
            'Wir können diese E-Mail gerade nicht senden. Bitte kontaktiere uns.',
        messageOffSignIn:
            'Wir können dir gerade keinen Anmeldelink mailen. Melde dich mit deinem Passwort oder mit Google an.',
        noMailToday:
            'Wir können heute keine E-Mails für Konten mehr senden. Versuch es morgen noch einmal.',
        noMailTodayPassword:
            'Wir können heute kaum noch E-Mails für Konten senden. Wenn keine E-Mail kommt, versuch es morgen noch einmal.',
        noMailTodaySignIn:
            'Wir können dir heute keinen Anmeldelink mailen. Melde dich mit deinem Passwort oder mit Google an, oder versuch es morgen noch einmal.',
        otherCustomer:
            'Du bist inzwischen mit einem anderen Konto angemeldet. Es wurde nichts gespeichert.',
        passwordTooShort: 'Nimm mindestens {minimum} Zeichen.',
        postcodeInvalid: 'Diese Postleitzahl ist ungültig.',
        postcodeUnavailable:
            'Die Adresssuche geht gerade nicht. Gib Straße und Ort selbst ein.',
        postcodeUnknown: 'Adresse nicht gefunden.',
        signInFailed:
            'Diese E-Mail-Adresse oder dieses Passwort stimmt nicht. Du kannst dich auch mit einem Link per E-Mail oder mit Google anmelden.',
        signInFailedGoogle:
            'Die Anmeldung mit Google hat nicht geklappt. Versuch es noch einmal oder wähle einen anderen Weg.',
        staffAddress: 'Melde dich auf der Seite für Mitarbeiter an.',
        tooManySignIns:
            'Zu viele Anmeldeversuche. Versuch es in ein paar Minuten noch einmal.',
        wrongPassword: 'Dieses Passwort stimmt nicht. Versuch es noch einmal.',
    },
    shop: {
        allergens: '{item} enthält Allergene, die du meiden möchtest: {names}.',
        alreadyOrdered: 'Du hast diese Bestellung schon aufgegeben.',
        busy: 'Gerade ist viel los. Versuch es in ein paar Sekunden noch einmal.',
        cartEmpty: 'Dein Warenkorb ist leer',
        checkDetails: 'Prüf deine Angaben und versuch es noch einmal.',
        choiceOff:
            'Deine Auswahl bei {group} gibt es nicht mehr. Nimm etwas anderes.',
        choiceRequired: 'Wähl noch etwas bei {group}.',
        choiceTooFew:
            'Wähl mindestens {minimum, plural, one {{minimum} Option} other {{minimum} Optionen}} bei {group}.',
        choiceTooMany:
            'Bei {group} kannst du höchstens {maximum, plural, one {{maximum} Option} other {{maximum} Optionen}} wählen.',
        confirmPickup:
            'Bestätige bitte noch, dass du diese Bestellung selbst abholst.',
        coupon: {
            alreadyAdded: 'Der Rabattcode „{code}“ wurde bereits angewendet.',
            email: 'Gib an der Kasse eine gültige E-Mail-Adresse ein, um den Rabattcode „{code}“ zu nutzen.',
            expired: 'Der Rabattcode „{code}“ ist abgelaufen.',
            maximum:
                'Der Rabattcode „{code}“ gilt bis einschließlich {amount}.',
            minimum: 'Der Rabattcode „{code}“ gilt ab {amount}.',
            notForAll:
                'Der Rabattcode „{code}“ gilt nicht für alles in deinem Warenkorb.',
            notForThese:
                'Der Rabattcode „{code}“ gilt nicht für die Artikel in deinem Warenkorb.',
            notOnOffer: 'Der Rabattcode „{code}“ gilt nicht für Angebote.',
            notYet: 'Der Rabattcode „{code}“ ist nicht gültig.',
            standsAlone:
                'Der Rabattcode „{code}“ wurde bereits angewendet und lässt sich nicht mit einem anderen Code kombinieren.',
            unknown: 'Den Rabattcode „{code}“ gibt es nicht.',
            used: 'Der Rabattcode „{code}“ wurde schon so oft genutzt wie möglich.',
        },
        couponGone: {
            gone: 'Der Rabattcode „{code}“ wurde aus deinem Warenkorb entfernt.',
            minimum:
                'Der Rabattcode „{code}“ gilt ab {amount} und wurde aus deiner Bestellung entfernt.',
            otherCode:
                'Der Rabattcode „{code}“ wurde aus deinem Warenkorb entfernt: Der Rabattcode „{other}“ lässt sich nicht mit einem anderen Code kombinieren.',
            points: 'Dein Rabatt mit Mino Punkten wurde entfernt: Der Rabattcode „{code}“ lässt sich nicht mit Mino Punkten kombinieren.',
            reason: 'Der Rabattcode „{code}“ wurde aus deinem Warenkorb entfernt: {reason}',
            sameCode:
                'Der Rabattcode „{code}“ wurde aus deinem Warenkorb entfernt: Dieser Code lässt sich nicht mit einem anderen kombinieren.',
        },
        dishMaximum: 'Höchstens {maximum}× {name} pro Bestellung.',
        gone: '{name} gibt es nicht mehr.',
        itemsMaximum:
            'Höchstens {maximum, plural, one {{maximum} Artikel} other {{maximum} Artikel}} pro Bestellung. Jedes Gericht in einem Paket zählt mit.',
        lineGone: 'Dieses Gericht ist nicht mehr in deinem Warenkorb.',
        noTimes: 'Gerade gibt es keine Abholzeiten. Melde dich bei uns.',
        off: '{name} ist gerade nicht verfügbar.',
        orderingOff: 'Online bestellen geht gerade nicht.',
        orderingOffUntil:
            'Online bestellen geht gerade nicht. Ab {moment} kannst du wieder bestellen.',
        packageGone: 'Dieses Paket gibt es nicht mehr.',
        paymentFailed:
            'Die Zahlung ließ sich nicht starten. Versuch es noch einmal oder wähl eine andere Zahlungsart. Klappt es weiterhin nicht, melde dich bei uns.',
        paymentWaits:
            'Wir bereiten deine Zahlung vor. Das dauert ein paar Sekunden.',
        points: 'Deine Mino Punkte lassen sich gerade nicht einlösen.',
        pointsGone:
            'Dein Punktestand hat sich gerade geändert. Du hast jetzt zu wenige Mino Punkte für diesen Rabatt. Wir haben den Rabatt entfernt. Prüf den Gesamtbetrag und schließ deine Bestellung erneut ab.',
        preorderClosed: '{name} kann nicht mehr vorbestellt werden.',
        preorderDays:
            'In deinem Warenkorb sind Vorbestellungen für verschiedene Abholtage. Bestell für jeden Tag einzeln.',
        required: {
            email: 'Gib deine E-Mail-Adresse ein.',
            firstName: 'Gib deinen Vornamen ein.',
            lastName: 'Gib deinen Nachnamen ein.',
            note: 'Schreib eine Anmerkung dazu.',
            phone: 'Gib deine Telefonnummer ein.',
        },
        stockGone: '{name} ist nicht vorrätig.',
        stockLow: 'Es gibt nur noch {left}× {name}.',
        timeFull:
            'Diese Abholzeit ist leider gerade ausgebucht. Wähl eine andere.',
        timeMissing: 'Wähl noch eine Abholzeit aus.',
        timeOff: 'Diese Abholzeit ist nicht verfügbar. Wähl eine andere.',
        tooLong:
            'Nutze höchstens {maximum, plural, one {{maximum} Zeichen} other {{maximum} Zeichen}}.',
        tooMany: 'Zu viele Anfragen. Versuch es später noch einmal.',
        totalChanged: 'Deine Bestellung hat sich geändert',
        validPhone: 'Gib eine gültige Telefonnummer ein.',
        weightMaximum: 'Höchstens {maximum} kg pro Bestellung.',
        welcome: {
            firstOrder:
                'Den Willkommensrabatt gibt es nur für deine erste Online-Bestellung. Wir haben den Code entfernt. Prüf die neue Summe und bestell noch einmal.',
            minimum:
                'Dein Willkommensrabatt gilt ab {amount}. Liegst du wieder darüber, kommt er von selbst zurück.',
            removed: 'Dein Willkommensrabatt wurde entfernt.',
            standsAlone:
                'Dein Willkommensrabatt wurde entfernt: Der Rabattcode „{code}“ lässt sich nicht mit einem anderen Code kombinieren.',
        },
    },
};
