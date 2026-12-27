import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        confirm: {
            asking: {
                text: 'Möchtest du eine E-Mail, wenn es dieses Gericht wieder gibt?',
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
    allPackages: 'Alle Pakete ansehen',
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
        clearFilters: 'Filter löschen',
        clearWord: 'Suche löschen',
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
        email: 'E-Mail',
        message: 'Schreib uns',
        route: 'Route',
    },
    facts: {
        address: 'Adresse',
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
        phone: 'Telefon',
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
            title: 'Einen Moment',
        },
    },
    orderFood: 'Essen bestellen',
    ourPackages: 'Schau dir unsere Pakete an',
    ownData: {
        busy: 'Einen Moment',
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
        name: 'Pakete',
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
    table: 'Tabelle',
    tableOf: 'Tabelle: {title}',
    usual: {
        allArticles: 'Alle Artikel',
        articles: 'Aus unserem Ratgeber',
        cart: 'Warenkorb',
        checkout: 'Zur Kasse',
        facts: 'Gut zu wissen',
        welcome: 'Willkommen bei Mino',
    },
};
