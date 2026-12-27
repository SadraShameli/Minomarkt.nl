import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'Teil dieses Pakets',
        several: 'Teil dieser Pakete',
    },
    kinds: {
        ayran: '{count, plural, one {{count} Ayran} other {{count} Ayran}}',
        baklava:
            '{count, plural, one {{count} Portion Baklava} other {{count} Portionen Baklava}}',
        burger: '{count, plural, one {{count} Burger} other {{count} Burger}}',
        cola: '{count, plural, one {{count} Cola} other {{count} Cola}}',
        dish: '{count, plural, one {{count} Gericht} other {{count} Gerichte}}',
        drink:
            '{count, plural, one {{count} Getränk} other {{count} Getränke}}',
        fries: '{count, plural, one {{count} Pommes} other {{count} Pommes}}',
        friesOorlog:
            '{count, plural, one {{count} Patat Oorlog} other {{count} Patat Oorlog}}',
        kapsalon:
            '{count, plural, one {{count} Kapsalon} other {{count} Kapsalons}}',
        nuggets:
            '{count, plural, =1 {Chicken Nuggets} one {{count} Chicken Nuggets} other {{count} Chicken Nuggets}}',
        pizza: '{count, plural, one {{count} Pizza} other {{count} Pizzen}}',
        platter:
            '{count, plural, one {{count} Grillteller} other {{count} Grillteller}}',
        salad: '{count, plural, one {{count} Salat} other {{count} Salate}}',
        turkishPizza:
            '{count, plural, one {{count} türkische Pizza} other {{count} türkische Pizzen}}',
        wings:
            '{count, plural, one {{count} Chicken Wing} other {{count} Chicken Wings}}',
        wrap: '{count, plural, one {{count} Wrap} other {{count} Wraps}}',
        wrapOrBun:
            '{count, plural, one {{count} Wrap oder Brötchen} other {{count} Wraps oder Brötchen}}',
    },
    morePackages: 'Mehr Pakete',
    photo: 'Foto {number}',
    photos: 'Fotos',
    pickup: {
        collect: {
            text:
                'Dein Essen steht warm für dich bereit: {place}. Parken ist kostenlos.',
            title: 'Hol dein Essen ab',
        },
        compose:
            'Wähl für jedes Gericht deine Optionen. Danach liegt das ganze Paket in deinem Warenkorb.',
        composeTitle: 'Stell dieses Paket zusammen',
        halal: {
            text:
                'Unser gesamtes Fleisch ist halal und wird jeden Tag frisch zubereitet.',
            title: '100 % halal',
        },
        moment: 'Wähl deine Abholzeit',
        order: {
            text: 'Du legst das ganze Paket auf einmal in deinen Warenkorb.',
            title: 'Bestell dieses Paket',
        },
        title: 'So funktioniert das Abholen',
    },
    productNumber: 'Artikelnummer: {number}',
    receipt: {
        apart: 'Einzeln bestellt',
        price: 'Paketpreis',
        saving: 'Paketvorteil',
        title: 'Preisübersicht',
    },
    related: 'Das passt dazu',
    reviews: {
        about:
            'Jeder kann eine Bewertung schreiben. Wir lesen jede Bewertung, bevor sie online geht. Steht „Verifizierter Kauf“ dabei, haben wir an der Bestellung gesehen, dass dieses Gericht wirklich gekauft wurde. Bei anderen Bewertungen haben wir das nicht geprüft. Die Note ist der Durchschnitt aller freigegebenen Bewertungen mit Sternen.',
        account: 'Deine Bewertung erscheint mit dem Namen aus deinem Konto.',
        agree:
            'Mit deiner Bewertung stimmst du unserer <link>Datenschutzerklärung</link> zu.',
        answer: 'Unsere Antwort',
        average: 'Im Durchschnitt {score} von 5 Sternen',
        buyer: 'Verifizierter Kauf',
        count:
            '{count, plural, one {{count} Bewertung} other {{count} Bewertungen}}',
        fields: {
            email: 'Gib deine E-Mail-Adresse ein.',
            name: 'Gib deinen Namen ein.',
            stars: 'Wähl die Anzahl der Sterne.',
            text: 'Schreib deine Bewertung.',
        },
        google: 'Bewerte uns auf Google',
        none: 'Noch keine Bewertungen. Schreib die erste.',
        send: 'Bewertung senden',
        stars: '{count, plural, one {{count} Stern} other {{count} Sterne}}',
        starsOf: '{stars} von 5 Sternen',
        thanks:
            'Danke für deine Bewertung! Wir prüfen jede Bewertung, bevor sie online geht.',
        title: 'Bewertungen',
        tooLong: 'Schreib höchstens {maximum} Zeichen.',
        tooMany:
            'Du hast in der letzten Stunde schon ein paar Bewertungen geschrieben. Versuch es später noch einmal.',
        unknownName: 'Kunde',
        what: 'Wie hat es dir geschmeckt?',
        write: 'Schreib eine Bewertung',
        yours: 'Deine Bewertung',
    },
    usage: 'Zubereitung',
};
