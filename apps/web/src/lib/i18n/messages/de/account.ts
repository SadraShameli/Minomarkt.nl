import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'Neue Adresse',
        back: 'Zurück zu den Adressen',
        cancel: 'Abbrechen',
        default: 'Standard',
        defaultChanged: 'Standardadresse aktualisiert.',
        edit: 'Bearbeiten',
        editNamed: 'Adresse bearbeiten: {name}',
        editTitle: 'Adresse bearbeiten',
        empty: 'Noch keine Adressen',
        errors: {
            noNumber: 'Die Hausnummer fehlt.',
            phone: 'Gib eine gültige Telefonnummer ein.',
            postcode: 'Gib eine Postleitzahl wie 1234 AB ein.',
        },
        labels: {
            address_1: 'Straße',
            address_2: 'Nummer und Zusatz',
            address_name: 'Name (z. B. Zuhause, Arbeit)',
            city: 'Ort',
            company: 'Firma',
            first_name: 'Vorname',
            last_name: 'Nachname',
            phone: 'Telefon',
            postal_code: 'Postleitzahl',
        },
        makeDefault: 'Als Standard',
        makeDefaultNamed: '{name} als Standardadresse nutzen',
        remove: 'Löschen',
        removed: 'Adresse gelöscht.',
        removeNamed: 'Adresse löschen: {name}',
        removeQuestion: 'Adresse löschen?',
        save: 'Adresse speichern',
        saveChanges: 'Änderungen speichern',
        saved: 'Adresse gespeichert.',
        title: 'Meine Adressen',
        useAsDefault: 'Als Standardadresse nutzen',
        why: 'Speichere mehrere Adressen, um schneller zu bestellen.',
    },
    allergens: {
        consent:
            'Ja, speichert meine Allergene. Das sind Gesundheitsdaten. Wir nutzen sie nur, um dich bei Gerichten und Bestellungen zu warnen.',
        consentMissing:
            'Stimm bitte erst zu, sonst dürfen wir deine Allergene nicht speichern.',
        kept: 'Deine Allergene bleiben gespeichert.',
        no: 'Nein, löschen',
        question:
            'Du hast angegeben, dass du folgende Allergene meiden möchtest: {names}. Wir warnen dich bei Gerichten, die sie enthalten. Das sind Gesundheitsdaten, deshalb bitten wir dich um deine Zustimmung. Du kannst sie jederzeit in deinen Einstellungen widerrufen.',
        questionTitle: 'Dürfen wir deine Allergene speichern?',
        removed: 'Deine Allergene sind gelöscht. Wir warnen dich nicht mehr.',
        save: 'Allergene speichern',
        saved: 'Deine Allergene sind gespeichert.',
        signedOut:
            'Du bist nicht mehr angemeldet. Melde dich wieder an und versuch es noch einmal.',
        text: 'Wähle aus, welche Allergene wir für dich bei Empfehlungen und Bestellungen vermeiden sollen.',
        title: 'Allergien',
        withdraw: 'Zustimmung widerrufen',
        yes: 'Ja, behalten',
    },
    claim: {
        add: 'Zu meinem Konto hinzufügen',
        added: '{count, plural, one {{count} frühere Bestellung wurde deinem Konto hinzugefügt.} other {{count} frühere Bestellungen wurden deinem Konto hinzugefügt.}}',
        found: 'Wir haben frühere Bestellungen mit deiner E-Mail-Adresse gefunden, die noch nicht in deinem Konto stehen.',
        linkSent:
            'Klick auf den Link in der E-Mail, um weiterzumachen. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
        morePending:
            '{count, plural, one {Noch {count} Mino Punkt wird nach der Abholung gutgeschrieben.} other {Noch {count} Mino Punkte werden nach der Abholung gutgeschrieben.}}',
        notConfirmed:
            'Bestätige deine E-Mail-Adresse, um frühere Bestellungen hinzuzufügen.',
        nothingLeft:
            'Deine früheren Bestellungen stehen schon in deinem Konto.',
        pending:
            '{count, plural, one {{count} Mino Punkt wird nach der Abholung gutgeschrieben.} other {{count} Mino Punkte werden nach der Abholung gutgeschrieben.}}',
        received:
            '{count, plural, one {Du hast {count} Mino Punkt bekommen.} other {Du hast {count} Mino Punkte bekommen.}}',
        sendLink: 'Link senden',
    },
    details: {
        currentPassword: 'Aktuelles Passwort',
        currentPasswordHint: 'Nur nötig, wenn du deine E-Mail-Adresse änderst.',
        defaultAddress: {
            text: 'Wird beim Bestellen schon ausgefüllt. Du kannst das auch leer lassen.',
            title: 'Standardadresse',
        },
        google: {
            connect: 'Verbinden',
            connected: 'Google-Konto verbunden.',
            connectLabel: 'Google-Konto verbinden',
            disconnect: 'Trennen',
            disconnected: 'Google-Konto getrennt.',
            disconnectLabel: 'Google-Konto trennen',
            isConnected: 'Mit deinem Konto verbunden.',
            isNotConnected: 'Noch nicht mit deinem Konto verbunden.',
            title: 'Mit Google anmelden',
        },
        names: {
            displayName: 'Anzeigename',
            firstName: 'Vorname',
            lastName: 'Nachname',
        },
        noConfirmation:
            'Wir konnten die Bestätigungsmail nicht senden. Deine E-Mail-Adresse wurde nicht geändert. Versuch es später noch einmal.',
        password: {
            change: 'Passwort ändern',
            first: 'Passwort festlegen',
            firstText:
                'Du hast noch kein eigenes Passwort. Fordere einen Link an, um eins zu wählen.',
            forgotten: 'Passwort vergessen? Link per E-Mail senden',
            linkSent:
                'Klick auf den Link in der E-Mail, um dein Passwort zu wählen. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
            linkSentBefore:
                'Du hast gerade erst einen Link angefordert. Warte kurz, bevor du einen neuen anforderst.',
            sendLink: 'Link senden',
        },
        passwordForEmail:
            'Gib dein aktuelles Passwort ein, um deine E-Mail-Adresse zu ändern.',
        save: 'Änderungen speichern',
        saved: 'Deine Daten sind gespeichert.',
        savedConfirmEmail:
            'Deine Daten sind gespeichert. Klick auf den Link in der E-Mail an {email}, um deine neue Adresse zu bestätigen. Bis dahin gilt noch deine alte Adresse. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
        text: 'Aktualisiere deinen Namen und deine E-Mail-Adresse.',
        title: 'Konto',
    },
    frame: {
        alreadySignedOut:
            'Du warst hier schon abgemeldet. Jetzt ist ein anderes Konto angemeldet.',
        everything: 'Alles',
        kind: 'Art',
        navigation: {
            details: 'Daten',
            label: 'Kontomenü',
            orders: 'Bestellungen',
            overview: 'Übersicht',
            points: 'Mino Punkte',
            pointsShort: 'Punkte',
            saved: 'Merkliste',
        },
        order: 'Essen bestellen',
        otherFilter: 'Wähle einen anderen Filter.',
        otherWord: 'Versuch es mit einem anderen Wort.',
        otherWordOrFilter: 'Versuch ein anderes Wort oder lösch die Filter.',
        retry: 'Noch einmal versuchen',
        signOut: 'Abmelden',
        tabs: {
            addresses: 'Adressen',
            details: 'Kontodetails',
            label: 'Meine Daten',
            preferences: 'Einstellungen',
        },
        titles: {
            account: 'Mein Konto',
            details: 'Meine Daten',
            order: 'Bestelldetails',
            orders: 'Meine Bestellungen',
            points: 'Mino Punkte',
            saved: 'Merkliste',
        },
    },
    orderAgain: {
        text: 'Wir legen deine Gerichte in den Warenkorb.',
        title: 'Noch einmal bestellen',
    },
    orders: {
        actions: {
            again: 'Nochmal',
            follow: 'Bestellung verfolgen',
            followShort: 'Verfolgen',
            look: 'Bestellung ansehen',
            lookShort: 'Ansehen',
            pay: 'Jetzt bezahlen',
        },
        all: 'Alle Bestellungen ansehen',
        count: '{count, plural, one {{count} Bestellung} other {{count} Bestellungen}}',
        details: {
            collector: 'Abholung durch',
            lines: 'Bestellung',
            note: 'Anmerkungen',
            phone: 'Telefon',
            pickup: 'Abholdaten',
            receipts: 'Belege',
        },
        empty: 'Noch keine Bestellungen',
        kinds: {
            cancelled: 'Storniert',
            notPickedUp: 'Nicht abgeholt',
            open: 'Laufend',
            pickedUp: 'Abgeholt',
        },
        more: '{names} und noch {count}',
        noneFound: 'Keine Bestellungen gefunden',
        notFound: 'Bestellung nicht gefunden',
        number: 'Bestellung {number}',
        pages: 'Seiten der Bestellungen',
        pickupMoment: 'Abholzeit:',
        products:
            '{count, plural, one {{count} Artikel} other {{count} Artikel}}',
        review: {
            text: 'Schreib eine Bewertung zu deinem Gericht.',
            title: 'Wie war’s?',
        },
        search: 'Nach Gericht oder Nummer suchen',
        text: 'Sieh dir deine Bestellungen und ihren Status an.',
        today: 'Heute',
    },
    overview: {
        again: 'Bestell das noch einmal',
        greeting: 'Hallo, {name}',
        greetingWaiting: 'Hallo, <name></name>',
        missingPage: 'Diese Seite gibt es nicht. Hier ist deine Übersicht.',
        ordered: 'Bestellt am {date}',
        pickup: 'Abholung: {day}',
        recent: 'Letzte Bestellungen',
        tiles: {
            addresses: '{count} gespeichert',
            details: 'Name, E-Mail-Adresse und Passwort',
            points: '{count, plural, one {{count} Mino Punkt} other {{count} Mino Punkte}}',
            pointsToGo:
                '{count, plural, one {Noch {count} Punkt bis {reward} Rabatt} other {Noch {count} Punkte bis {reward} Rabatt}}',
            pointsWorth: '{worth} zum Einlösen',
            preferences: 'Allergien und Abholzeit',
            saved: '{count, plural, one {{count} gespeichertes Gericht} other {{count} gespeicherte Gerichte}}',
        },
        title: 'Konto',
    },
    ownData: {
        cancel: 'Abbrechen',
        copy: 'Kopie deiner Daten anfordern',
        copyAsked:
            'Klick auf den Link in der E-Mail, um deine Kopie anzufordern. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
        erase: 'Konto löschen',
        eraseAsked:
            'Wir löschen dein Konto erst, wenn du auf den Link in der E-Mail klickst. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
        erased: 'Deine Adressen, Favoriten, Allergene und Mino Punkte sind dann weg. Das lässt sich nicht rückgängig machen.',
        eraseQuestion: 'Konto löschen?',
        kept: 'Die Beträge und Gerichte deiner Bestellungen bewahren wir 7 Jahre für die Steuer auf, ohne deinen Namen und deine Kontaktdaten.',
        text: 'Du kannst eine Kopie deiner Daten bekommen oder dein Konto löschen lassen. Du bestätigst das mit einem Link in deiner E-Mail.',
        title: 'Deine Daten',
        waitsForOrder:
            'Es läuft noch eine Bestellung. Wir löschen dein Konto, sobald sie abgeschlossen ist.',
    },
    points: {
        count: '{count, plural, one {{count} Eintrag} other {{count} Einträge}}',
        earning:
            'Du sammelst {rate} {count, plural, one {Punkt} other {Punkte}} pro {euro}.',
        enough: 'Du hast genug Punkte für einen Rabatt. Lös sie beim Bestellen ein.',
        enoughFor: 'Du kannst jetzt beim Bestellen {discount} Rabatt einlösen.',
        expiresNext:
            '{count, plural, one {{count} Punkt verfällt am {date}.} other {{count} Punkte verfallen am {date}.}}',
        expiry: {
            inactivity:
                '{count, plural, one {Deine Punkte verfallen nach {count} Tag ohne neue Punkte oder Rabatt.} other {Deine Punkte verfallen nach {count} Tagen ohne neue Punkte oder Rabatt.}}',
            never: 'Deine Punkte verfallen nicht.',
            rolling:
                '{count, plural, one {Deine Punkte verfallen {count} Tag nach dem Sammeln.} other {Deine Punkte verfallen {count} Tage nach dem Sammeln.}}',
        },
        filters: {
            earned: 'Gesammelt',
            redeemed: 'Eingelöst',
        },
        history: 'Punkteübersicht',
        howItWorks: 'So sammelst du',
        kinds: {
            earned: 'Gesammelt',
            expired: 'Verfallen',
            manual: 'Korrektur',
            pending: 'Unterwegs',
            redeemed: 'Eingelöst',
            restored: 'Zurückgebucht',
            reversed: 'Abgezogen',
        },
        negative: 'Das verrechnen wir mit deinen nächsten Punkten.',
        none: 'Du hast noch keine Punkte gesammelt.',
        noneFound: 'Keine Einträge gefunden',
        off: 'Mino Punkte kannst du im Moment nicht sammeln.',
        pages: 'Seiten der Punkteübersicht',
        progress: 'Fortschritt bis zu deinem Mino-Punkte-Rabatt',
        progressValue: '{balance} von {target} Punkten',
        reversedWithOrder:
            'Wird eine Bestellung storniert oder erstattet, buchen wir die dafür gesammelten Punkte zurück.',
        steps: {
            collect: {
                text: 'Deine Punkte werden nach der Abholung gutgeschrieben.',
                title: 'Hol deine Bestellung ab',
            },
            earn: {
                deposit: 'Pfand zählt nicht mit.',
                title: 'Sammle bei jeder Bestellung',
            },
            redeem: {
                minimum:
                    '{count, plural, one {Ab {count} Punkt bekommst du Rabatt.} other {Ab {count} Punkten bekommst du Rabatt.}}',
                minimumReward:
                    '{count, plural, one {Ab {count} Punkt bekommst du {reward} Rabatt.} other {Ab {count} Punkten bekommst du {reward} Rabatt.}}',
                text: 'Du löst sie beim Bestellen ein.',
                title: 'Lös sie ein',
                worth: 'Jeder Punkt ist {worth} wert.',
            },
        },
        table: {
            afterPickup: 'Gutschrift nach der Abholung',
            balance: 'Guthaben',
            date: 'Datum',
            order: 'Bestellung',
            points: 'Punkte',
            value: 'Wert',
            what: 'Beschreibung',
        },
        toGo: '{count, plural, one {Noch {count} Punkt bis zum Rabatt.} other {Noch {count} Punkte bis zum Rabatt.}}',
        toGoReward:
            '{count, plural, one {Noch {count} Punkt bis {reward} Rabatt.} other {Noch {count} Punkte bis {reward} Rabatt.}}',
        toGoWaiting:
            'Noch <points></points> Punkte bis <reward></reward> Rabatt.',
        unit: '{count, plural, one {Punkt} other {Punkte}}',
        worth: 'Wert {worth}',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'Aktionen, neue Gerichte und Angebote der Saison.',
                title: 'Newsletter',
            },
            reminder: {
                text: 'Eine kurze Erinnerung an dem Tag, an dem du deine Bestellung abholst.',
                title: 'Erinnerung zur Abholung',
            },
            reviewRequest: {
                text: 'Nach der Abholung fragen wir, wie es dir geschmeckt hat.',
                title: 'Bitte um Bewertung',
            },
            title: 'Nachrichten',
        },
        pickupTime: {
            none: 'Keine Präferenz',
            text: 'Beim Bestellen wählen wir diese Abholzeit aus, wenn sie frei ist.',
            title: 'Gewünschte Abholzeit',
        },
        save: 'Einstellungen speichern',
        saved: 'Einstellungen gespeichert.',
        savedNewsletterBusy:
            'Deine Einstellungen sind gespeichert, nur der Newsletter nicht. Wir können heute keine Bestätigungsmails mehr senden. Schalte den Newsletter morgen noch einmal ein.',
        savedNewsletterFailed:
            'Deine Einstellungen sind gespeichert, aber die Anmeldung zum Newsletter hat nicht geklappt. Versuch es später noch einmal.',
        savedNewsletterInvited:
            'Einstellungen gespeichert. Klick auf den Link in der E-Mail, die wir dir schicken, um dich zum Newsletter anzumelden.',
    },
    saved: {
        empty: 'Deine Merkliste ist noch leer.',
        noneFound: 'Keine Gerichte gefunden',
        pages: 'Seiten deiner Merkliste',
        search: 'In deiner Merkliste suchen',
        text: 'Speichere deine Lieblingsgerichte, um sie später schnell wiederzufinden und zu bestellen.',
    },
};
