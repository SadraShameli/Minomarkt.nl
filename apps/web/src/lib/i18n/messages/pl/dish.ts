import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'W tym zestawie',
        several: 'W tych zestawach',
    },
    kinds: {
        ayran:
            '{count, plural, one {{count} ayran} few {{count} ayrany} many {{count} ayranów} other {{count} ayranu}}',
        baklava:
            '{count, plural, one {{count} porcja baklawy} few {{count} porcje baklawy} many {{count} porcji baklawy} other {{count} porcji baklawy}}',
        burger:
            '{count, plural, one {{count} burger} few {{count} burgery} many {{count} burgerów} other {{count} burgera}}',
        cola:
            '{count, plural, one {{count} cola} few {{count} cole} many {{count} coli} other {{count} coli}}',
        dish:
            '{count, plural, one {{count} danie} few {{count} dania} many {{count} dań} other {{count} dania}}',
        drink:
            '{count, plural, one {{count} napój} few {{count} napoje} many {{count} napojów} other {{count} napoju}}',
        fries:
            '{count, plural, one {{count} porcja frytek} few {{count} porcje frytek} many {{count} porcji frytek} other {{count} porcji frytek}}',
        friesOorlog:
            '{count, plural, one {{count} patat oorlog} few {{count} patat oorlog} many {{count} patat oorlog} other {{count} patat oorlog}}',
        kapsalon:
            '{count, plural, one {{count} kapsalon} few {{count} kapsalony} many {{count} kapsalonów} other {{count} kapsalonu}}',
        nuggets:
            '{count, plural, =1 {nuggetsy z kurczaka} one {{count} nugget} few {{count} nuggetsy} many {{count} nuggetsów} other {{count} nuggetsa}}',
        pizza:
            '{count, plural, one {{count} pizza} few {{count} pizze} many {{count} pizz} other {{count} pizzy}}',
        platter:
            '{count, plural, one {{count} talerz} few {{count} talerze} many {{count} talerzy} other {{count} talerza}}',
        salad:
            '{count, plural, one {{count} sałatka} few {{count} sałatki} many {{count} sałatek} other {{count} sałatki}}',
        turkishPizza:
            '{count, plural, one {{count} pizza turecka} few {{count} pizze tureckie} many {{count} pizz tureckich} other {{count} pizzy tureckiej}}',
        wings:
            '{count, plural, one {{count} skrzydełko} few {{count} skrzydełka} many {{count} skrzydełek} other {{count} skrzydełka}}',
        wrap:
            '{count, plural, one {{count} wrap} few {{count} wrapy} many {{count} wrapów} other {{count} wrapa}}',
        wrapOrBun:
            '{count, plural, one {{count} wrap lub bułka} few {{count} wrapy lub bułki} many {{count} wrapów lub bułek} other {{count} wrapa lub bułki}}',
    },
    morePackages: 'Więcej zestawów',
    photo: 'Zdjęcie {number}',
    photos: 'Zdjęcia',
    pickup: {
        collect: {
            text:
                'Gorące jedzenie czeka na Ciebie: {place}. Parking jest bezpłatny.',
            title: 'Odbierz jedzenie',
        },
        compose:
            'Wybierz opcje do każdego dania. Potem cały zestaw trafi do koszyka.',
        composeTitle: 'Skomponuj ten zestaw',
        halal: {
            text:
                'Całe nasze mięso jest halal i codziennie świeżo przygotowywane.',
            title: '100% halal',
        },
        moment: 'Wybierz godzinę odbioru',
        order: {
            text: 'Cały zestaw dodajesz do koszyka jednym kliknięciem.',
            title: 'Zamów ten zestaw',
        },
        title: 'Jak działa odbiór',
    },
    productNumber: 'Numer produktu: {number}',
    receipt: {
        apart: 'Osobno',
        price: 'Cena zestawu',
        saving: 'Oszczędność',
        title: 'Podsumowanie ceny',
    },
    related: 'Może też Ci posmakuje',
    reviews: {
        about:
            'Każdy może napisać opinię. Czytamy każdą opinię przed publikacją. „Potwierdzony zakup” oznacza, że widzieliśmy w zamówieniu zakup tego dania. Przy innych opiniach tego nie sprawdzaliśmy. Ocena to średnia wszystkich zatwierdzonych opinii z gwiazdkami.',
        account: 'Przy opinii pojawi się imię z Twojego konta.',
        agree:
            'Wysyłając opinię, akceptujesz naszą <link>politykę prywatności</link>.',
        answer: 'Nasza odpowiedź',
        average: 'Średnio {score} na 5 gwiazdek',
        buyer: 'Potwierdzony zakup',
        count:
            '{count, plural, one {{count} opinia} few {{count} opinie} many {{count} opinii} other {{count} opinii}}',
        fields: {
            email: 'Wpisz swój adres e-mail.',
            name: 'Wpisz swoje imię.',
            stars: 'Wybierz liczbę gwiazdek.',
            text: 'Napisz swoją opinię.',
        },
        google: 'Oceń nas w Google',
        none: 'Nie ma jeszcze opinii. Napisz pierwszą.',
        send: 'Wyślij opinię',
        stars:
            '{count, plural, one {{count} gwiazdka} few {{count} gwiazdki} many {{count} gwiazdek} other {{count} gwiazdki}}',
        starsOf: '{stars} na 5 gwiazdek',
        thanks:
            'Dziękujemy za opinię! Sprawdzamy każdą opinię przed publikacją.',
        title: 'Opinie',
        tooLong: 'Użyj najwyżej {maximum} znaków.',
        tooMany:
            'W ciągu ostatniej godziny przyszło od Ciebie już kilka opinii. Spróbuj ponownie później.',
        unknownName: 'Klient',
        what: 'Jak smakowało?',
        write: 'Napisz opinię',
        yours: 'Twoja ocena',
    },
    usage: 'Sposób przygotowania',
};
