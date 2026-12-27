import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        code: {
            asking: {
                title: 'Bestätige deine Verfügbarkeits\u00ADmeldung',
            },
            button: 'Bestätigen',
            done: {
                text: 'Wir sagen dir Bescheid, sobald du dieses Gericht wieder bestellen kannst.',
                title: 'Deine Verfügbarkeits\u00ADmeldung ist aktiv',
            },
            failed: {
                text: 'Dieser Link ist abgelaufen oder stimmt nicht. Fordere die Meldung beim Gericht noch einmal an.',
                title: 'Bestätigen hat nicht geklappt',
            },
        },
        page: 'Verfügbarkeitsmeldung',
        stop: {
            asking: {
                text: 'Möchtest du keine E-Mail mehr, wenn es dieses Gericht wieder gibt?',
                title: 'Verfügbarkeits\u00ADmeldung abbestellen?',
            },
            button: 'Abmelden',
            done: {
                text: 'Wir schicken dir zu diesem Gericht keine Nachricht mehr.',
                title: 'Du bist abgemeldet',
            },
            failed: {
                text: 'Dieser Abmeldelink funktioniert nicht. Melde dich bei uns, dann erledigen wir das für dich.',
                title: 'Abmelden hat nicht geklappt',
            },
        },
    },
    article: {
        cateringText:
            'Sag uns das Datum, die Anzahl der Personen und deine Wünsche. Wir melden uns bei dir wegen Menü, Preis und Abholung.',
        cateringTitle: 'Essen für eine Gruppe?',
        changed: 'Aktualisiert am <date>{date}</date>',
        minutes: '{minutes} Min. Lesezeit',
        more: 'Mehr aus unserem Ratgeber',
        orderAction: 'Online bestellen',
        orderText:
            'Bestell online bei {shop} und hol dein Essen warm ab: {place}.',
        orderTitle: 'Appetit bekommen?',
    },
    articles: {
        all: 'Alle',
        count: '{count, plural, one {{count} Artikel} other {{count} Artikel}}',
        noAnswer:
            'Die Suche klappt gerade nicht. Versuch es gleich noch einmal.',
        none: 'Keine Artikel gefunden',
        otherFilter: 'Wähle einen anderen Filter.',
        otherWord: 'Versuch ein anderes Wort.',
        otherWordOrFilter: 'Versuch ein anderes Wort oder lösche die Filter.',
        pager: 'Seiten mit Artikeln',
        search: 'Artikel suchen',
        topic: 'Thema',
    },
    callUs: 'Ruf uns an',
    catering: {
        action: 'Catering anfragen',
        pickup: 'Du holst deine Bestellung bei {shop} ab, {street} in {city}.',
        steps: 'So funktioniert’s',
    },
    contact: {
        message: 'Schreib uns',
        route: 'Route',
    },
    cookies: {
        head: {
            name: 'Name',
            period: 'Dauer',
            purpose: 'Zweck',
            sharing: 'Weitergabe von Daten',
            title: 'Cookies',
            use: 'Wofür',
        },
        nothingStored: 'Dieser Dienst setzt keine Cookies auf unserer Seite.',
        notShared: 'Diese Daten werden nicht weitergegeben.',
        periods: {
            browser: 'Bis du den Browser schließt',
            cartOrTab:
                'Bis die Gerichte in deinem Warenkorb liegen oder du den Tab schließt',
            cleared: 'Bis du sie löschst',
            customer:
                '14 Tage mit „Angemeldet bleiben“, sonst bis du den Browser schließt, höchstens 2 Tage',
            day: '1 Tag',
            days10: '10 Tage',
            days14: '14 Tage',
            hour: '1 Stunde',
            hourOrTab: '1 Stunde oder bis du den Tab schließt',
            hours10: '10 Stunden',
            link: 'Bis du den Link benutzt, höchstens 1 Stunde',
            minutes10: '10 Minuten',
            minutes2: '2 Minuten',
            minutes20: '20 Minuten',
            minutes30: '30 Minuten',
            months6: '6 Monate',
            orderOrTab: 'Bis du bestellst oder den Tab schließt',
            refusal: 'Bis du Statistik ablehnst oder es selbst löschst',
            seen: 'Bis du sie gesehen hast, höchstens 10 Minuten',
            signedIn: 'So lange, wie du angemeldet bleibst',
            tab: 'Bis du den Tab schließt',
            testOrder: '60 Minuten oder bis die Bestellung da ist',
            year: '1 Jahr',
            years2: '2 Jahre',
        },
        purposes: {
            accountLink:
                'Speichert den Link aus deiner E-Mail, bis du auf den Knopf klickst',
            analyticsFlash:
                'Zählt Anmeldung, neues Konto, Bewertung oder erneute Bestellung nach einer neuen Seite',
            cart: 'Speichert deinen Warenkorb',
            cartCount: 'Zeigt, wie viel in deinem Warenkorb liegt',
            checkoutDraft: 'Speichert, was du an der Kasse eingibst',
            choice: 'Merkt sich deine Cookie-Auswahl',
            customer: 'Hält dich angemeldet',
            dishPreview: 'Zeigt ein Gericht, bevor es online ist',
            formDraft:
                'Speichert, was du in einem Formular deines Kontos eingibst',
            googleState:
                'Sorgt dafür, dass nur du die Anmeldung bei Google abschließt',
            joinPages: 'Fügt die Seiten eines Besuchs zusammen',
            language: 'Merkt sich die Sprache, die du gewählt hast',
            map: 'Merkt sich, dass du die Karte sehen willst',
            menuBoard: 'Merkt sich deine Auswahl auf der Seite Menu TV',
            messages:
                'Bringt eine Nachricht auf die nächste Seite, zum Beispiel was sich nach dem Anmelden oder erneuten Bestellen in deinem Warenkorb geändert hat',
            orderAgain:
                'Sorgt dafür, dass ein Link zum erneuten Bestellen nur einmal bestellt',
            orderPass:
                'Lässt den Inhaber eine Testbestellung aufgeben, während Bestellen aus ist. Besucher bekommen dieses Cookie nicht',
            origin: 'Merkt sich, über welche Seite du kamst',
            pagePassword:
                'Merkt sich, dass du das Passwort einer geschützten Seite eingegeben hast',
            pagePreview: 'Zeigt eine Seite, bevor sie online ist',
            recording: 'Hält die Aufzeichnung eines Besuchs zusammen',
            returning: 'Erkennt einen wiederkehrenden Besucher',
            searchChoice: 'Merkt sich, welches Suchergebnis du gewählt hast',
            searcher: 'Erkennt einen Besucher, der sucht',
            searchWord:
                'Merkt sich, bei welchem Suchwort du ein Ergebnis gewählt hast',
            signedIn:
                'Merkt sich, dass du angemeldet bist, ohne Daten über dich',
            staff: 'Hält einen Mitarbeiter angemeldet',
            staffLanguage: 'Merkt sich die Sprache der Verwaltung',
            staffLook: 'Merkt sich Sprache und Farben der Verwaltung',
            staffNotices:
                'Merkt sich, welche Meldungen in der Verwaltung gelesen sind',
            staffReload:
                'Verhindert, dass die Verwaltung immer wieder neu lädt',
            staffState: 'Verbindet die Anmeldung mit diesem Browser',
            staffTheme: 'Merkt sich hell oder dunkel in der Verwaltung',
            toldCoupons:
                'Merkt sich, über welchen verfallenen Rabattcode du nach dem Anmelden schon Bescheid weißt',
            welcome:
                'Merkt sich, dass du auf der Willkommensseite warst, damit du den Willkommensrabatt bekommst',
        },
        services: {
            ads: {
                name: 'Google-Werbung',
                use: 'Google darf Daten zu deinem Besuch und deiner Bestellung nutzen, um ein Profil zu erstellen, Werbung auf anderen Seiten auf dich abzustimmen und zu messen, ob sie wirkt. Auf unserer Seite gibt es keine Werbung. Startet erst nach deiner Einwilligung.',
            },
            algolia: {
                name: 'Suche mit Algolia',
                use: 'Sucht Gerichte und Seiten, wenn du ein Suchwort eintippst. Algolia bekommt dann deine Suchwörter und deine IP-Adresse.',
            },
            algoliaMeasuring: {
                name: 'Algolia-Messungen',
                use: 'Misst, welche Suchergebnisse gewählt und welche Gerichte danach bestellt werden. Startet erst nach deiner Einwilligung.',
            },
            analytics: {
                name: 'Google Analytics',
                use: 'Zählt Besucher und Bestellungen. Läuft, bis du ablehnst.',
            },
            clarity: {
                name: 'Clarity',
                use: 'Zeigt, wie Besucher eine Seite nutzen. Startet erst nach deiner Einwilligung.',
            },
            googleSignIn: {
                name: 'Anmelden mit Google',
                use: 'Knopf zum Anmelden mit deinem Google-Konto, auf den Seiten Konto und Kasse.',
            },
            maps: {
                name: 'Google Maps',
                use: 'Zeigt die Karte mit unserem Laden. Lädt erst nach deiner Einwilligung oder wenn du auf Karte zeigen klickst. Google bekommt dann deine IP-Adresse.',
            },
            mollie: {
                name: 'Mollie',
                use: 'Bezahlen mit iDEAL oder Karte. Die Kartenfelder kommen von Mollie und laden erst, wenn du Karte wählst. Mollie bekommt dann deine IP-Adresse.',
            },
            origin: {
                name: 'Herkunft der Bestellungen',
                use: 'Speichert bei einer Bestellung, über welche Seite du kamst. Läuft, bis du ablehnst.',
            },
            reviews: {
                name: 'Google-Kundenrezensionen',
                use: 'Fragt nach einer Bestellung, ob Google dich per E-Mail um eine Bewertung bitten darf. Startet erst nach deiner Einwilligung.',
            },
            sentry: {
                name: 'Sentry-Aufzeichnungen',
                use: 'Zeichnet manchmal auf, wie eine Seite funktioniert, damit wir Fehler finden. Aller Text und alles, was du eingibst, ist verborgen. Startet erst nach deiner Einwilligung. Fehlermeldungen und Messungen der Geschwindigkeit können auch ohne Einwilligung an Sentry gehen. Was darin steht, liest du in unserer Datenschutzerklärung.',
            },
            shop: {
                name: 'Mino Grill & Toast',
                use: 'Warenkorb, Bestellung, Anmeldung in deinem Konto und deine Cookie-Auswahl.',
            },
            staff: {
                name: 'Nur für Mitarbeiter',
                use: 'Anmelden und Arbeiten in der Verwaltung. Besucher bekommen diese Cookies nicht.',
            },
            tagManager: {
                name: 'Google Tag Manager',
                use: 'Startet Google Analytics und Clarity und gibt deine Cookie-Auswahl an Google weiter. Lädt ab deinem ersten Besuch, bis du Statistik und Marketing ablehnst. Google bekommt dann deine IP-Adresse und Angaben zu deinem Browser.',
            },
        },
        sharedWith: 'Diese Daten gehen an {company}.',
    },
    facts: {
        daily: 'Täglich von {opens} bis {closes} Uhr',
        day: '{day} von {opens} bis {closes} Uhr',
        delivery: 'Lieferung',
        elsewhere:
            'Lieber liefern lassen? Schau auf {service}, ob deine Adresse im Liefergebiet liegt.',
        order: 'Bestellen',
        ownPickup:
            '{shop} liefert nicht selbst. Du bestellst online und holst dein Essen hier ab: {place}.',
        parking: 'Parken',
        parkingFree: 'Parken ist kostenlos: {place}.',
        pay: 'Bezahlen',
        pickup: 'Essen abholen',
        ways: {
            applepay: 'mit Apple Pay',
            bancontact: 'mit Bancontact',
            cash: 'bar bei der Abholung',
            creditcard: 'mit Karte',
            ideal: 'mit iDEAL oder Wero',
            paypal: 'mit PayPal',
        },
        waysToPay: '{ways} oder {last}',
    },
    home: {
        address: 'Du findest uns hier: {street} in {city}.',
        addressInCentre: 'Du findest uns in {centre}, {street} in {city}.',
        favourites: 'Beliebt',
        pizzas: 'Pizzen',
    },
    legal: {
        consent: 'Einwilligung verwalten',
        dutchCounts:
            'Diese Übersetzung soll dir helfen. Es gilt der niederländische Text.',
        dutchText: 'Niederländischen Text lesen',
    },
    link: {
        contact: 'Kontakt aufnehmen',
        tooMany:
            'Das waren zu viele Versuche. Warte kurz und versuch es dann noch einmal.',
    },
    missing: {
        seeAll: 'Alles ansehen',
        text: 'Diese Seite gibt es nicht oder sie ist umgezogen. Such ein Gericht oder wähle eine Kategorie.',
        title: 'Diese Seite ist aufgegessen',
    },
    newsletter: {
        again: 'Noch einmal anmelden',
        done: {
            text: 'Schön, dass du dabei bist! Ab jetzt bekommst du unseren Newsletter. Abmelden geht jederzeit, unten in jeder E-Mail.',
            title: 'Du bist angemeldet',
        },
        failed: {
            text: 'Dieser Link ist abgelaufen oder wurde schon benutzt. Melde dich unten auf dieser Seite noch einmal an.',
            title: 'Anmelden hat nicht geklappt',
        },
        trail: 'Newsletter',
        waiting: {
            text: 'Wir konnten deine Anmeldung gerade nicht abschließen. Klick in ein paar Minuten noch einmal auf den Link in der E-Mail.',
        },
    },
    orderFood: 'Essen bestellen',
    ourPackages: 'Schau dir unsere Pakete an',
    ownData: {
        deadLink:
            'Dieser Link funktioniert nicht mehr. Fordere deine Daten in deinem Konto noch einmal an.',
        fileName: 'meine-daten',
        machine: 'Als Datendatei (JSON)',
        readable: 'Daten herunterladen',
        saved: 'Geklappt. Die Datei ist bei deinen Downloads.',
        text: 'Hier lädst du die Kopie deiner Daten herunter. Das geht 7 Tage lang, so oft du willst. Bewahre die Datei an einem sicheren Ort auf. Mit der Datendatei kann ein anderes Programm deine Daten einlesen.',
        title: 'Meine Daten',
        wrongLink:
            'Dieser Link stimmt nicht. Fordere deine Daten in deinem Konto noch einmal an.',
    },
    packages: {
        googleText:
            'Menüs und Pakete bei [winkel]: Pizza, Döner, Kapsalon und Snacks günstig zusammen bestellen und warm abholen in [plaats].',
        question: 'Worauf hast du Lust?',
        text: 'Pizza, Döner, Kapsalon, Snacks und Getränke zusammen zum kleinen Preis, vom Menü für dich allein bis zum Paket für die ganze Familie. Stell dein Paket zusammen und hol es warm ab in [plaats].',
        title: 'Pakete und Menüs',
    },
    password: {
        field: 'Passwort',
        open: 'Seite öffnen',
        text: 'Gib das Passwort ein, um die Seite zu öffnen.',
        title: 'Diese Seite ist geschützt',
        trail: 'Geschützte Seite',
        wait: 'Das waren zu viele Versuche.\nVersuch es in {count, plural, one {{count} Minute} other {{count} Minuten}} noch einmal.',
        wrong: 'Dieses Passwort stimmt nicht.\nVersuch es noch einmal.',
    },
    receipt: {
        notFound: 'Wir können diesen Beleg nicht finden.',
        notMade:
            'Der Beleg kann gerade nicht erstellt werden. Versuch es gleich noch einmal.',
    },
    shop: 'Laden',
    stop: {
        button: 'Abmelden',
        failed: {
            text: 'Dieser Abmeldelink funktioniert nicht. Melde dich bei uns, dann erledigen wir das für dich.',
            title: 'Abmelden hat nicht geklappt',
        },
        page: 'Abmelden',
        reminder: {
            asking: {
                text: 'Möchtest du keine Abholerinnerungen mehr von uns bekommen? Andere Nachrichten zu deinen Bestellungen bekommst du weiterhin.',
                title: 'Keine Abhol\u00ADerinnerungen mehr?',
            },
            done: {
                text: 'Wir schicken dir keine Abholerinnerungen mehr. Andere Nachrichten zu deinen Bestellungen bekommst du weiterhin.',
                title: 'Du bist abgemeldet',
            },
        },
        review: {
            asking: {
                text: 'Möchtest du keine Bitten um Bewertungen mehr von uns bekommen? Nachrichten zu deinen Bestellungen bekommst du weiterhin.',
                title: 'Keine Bewertungs\u00ADanfragen mehr?',
            },
            done: {
                text: 'Wir schicken dir keine Bitten um Bewertungen mehr. Nachrichten zu deinen Bestellungen bekommst du weiterhin.',
                title: 'Du bist abgemeldet',
            },
        },
    },
    titles: {
        order: 'Deine Bestellung',
        payment: 'Zahlung abschließen',
    },
    usual: {
        allArticles: 'Alle Artikel',
        articles: 'Aus unserem Ratgeber',
        cart: 'Warenkorb',
        checkout: 'Zur Kasse',
        facts: 'Gut zu wissen',
        welcome: 'Willkommen bei Mino',
    },
};
