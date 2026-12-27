import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        confirm: {
            asking: {
                text: 'Chcesz dostać e-mail, gdy to danie wróci?',
                title: 'Potwierdź powiadomienie',
            },
            button: 'Potwierdź',
            done: {
                text: 'Damy ci znać, gdy tylko to danie znów będzie można zamówić.',
                title: 'Powiadomienie włączone',
            },
            failed: {
                text: 'Ten link wygasł albo jest niepoprawny. Poproś o powiadomienie jeszcze raz na stronie dania.',
                title: 'Nie udało się potwierdzić',
            },
        },
        page: 'Powiadomienie o dostępności',
        stop: {
            asking: {
                text: 'Nie chcesz już e-maila, gdy to danie wróci?',
                title: 'Wyłączyć powiadomienie?',
            },
            button: 'Wypisz się',
            done: {
                text: 'Nie będziemy już pisać do ciebie o tym daniu.',
                title: 'Wypisano cię',
            },
            failed: {
                text: 'Ten link do wypisania nie działa. Skontaktuj się z nami, a zrobimy to za ciebie.',
                title: 'Nie udało się wypisać',
            },
        },
    },
    allPackages: 'Zobacz wszystkie zestawy',
    article: {
        cateringText:
            'Podaj nam datę, liczbę osób i życzenia. Odezwiemy się w sprawie menu, ceny i odbioru.',
        cateringTitle: 'Jedzenie dla grupy?',
        changed: 'Aktualizacja: <date>{date}</date>',
        minutes: '{minutes} min czytania',
        more: 'Więcej z naszego poradnika',
        orderAction: 'Zamów online',
        orderText: 'Zamów online w {shop} i odbierz ciepłe jedzenie: {place}.',
        orderTitle: 'Narobiliśmy ci smaka?',
    },
    articles: {
        all: 'Wszystko',
        clearFilters: 'Wyczyść filtry',
        clearWord: 'Wyczyść wyszukiwanie',
        count:
            '{count, plural, one {{count} artykuł} few {{count} artykuły} many {{count} artykułów} other {{count} artykułu}}',
        noAnswer: 'Wyszukiwanie chwilowo nie działa. Spróbuj za moment.',
        none: 'Nie znaleziono artykułów',
        otherFilter: 'Wybierz inny filtr.',
        otherWord: 'Spróbuj innego słowa.',
        otherWordOrFilter: 'Spróbuj innego słowa albo wyczyść filtry.',
        pager: 'Strony z artykułami',
        search: 'Szukaj artykułu',
        topic: 'Temat',
    },
    callUs: 'Zadzwoń',
    catering: {
        action: 'Zapytaj o catering',
        pickup: 'Zamówienie odbierasz w {shop}, {street}, {city}.',
        steps: 'Jak to działa',
    },
    contact: {
        email: 'E-mail',
        message: 'Napisz do nas',
        route: 'Dojazd',
    },
    facts: {
        address: 'Adres',
        daily: 'Codziennie od {opens} do {closes}',
        day: '{day} od {opens} do {closes}',
        delivery: 'Dostawa',
        elsewhere:
            'Wolisz z dostawą? Sprawdź w {service}, czy twój adres jest w strefie dostaw.',
        order: 'Zamawianie',
        ownPickup:
            '{shop} nie dowozi samodzielnie. Zamawiasz online i odbierasz jedzenie tutaj: {place}.',
        parking: 'Parking',
        parkingFree: 'Parking jest bezpłatny: {place}.',
        pay: 'Płatność',
        phone: 'Telefon',
        pickup: 'Odbiór jedzenia',
        ways: {
            applepay: 'przez Apple Pay',
            bancontact: 'przez Bancontact',
            cash: 'gotówką przy odbiorze',
            creditcard: 'kartą',
            ideal: 'przez iDEAL lub Wero',
            paypal: 'przez PayPal',
        },
        waysToPay: '{ways} lub {last}',
    },
    home: {
        address: 'Znajdziesz nas tutaj: {street}, {city}.',
        addressInCentre: 'Znajdziesz nas w {centre}, {street}, {city}.',
        favourites: 'Ulubione',
        pizzas: 'Pizze',
    },
    legal: {
        consent: 'Zarządzaj zgodami',
        dutchCounts:
            'To tłumaczenie ma ci pomóc. Obowiązuje tekst niderlandzki.',
        dutchText: 'Przeczytaj tekst niderlandzki',
    },
    link: {
        contact: 'Skontaktuj się',
        tooMany: 'Za dużo prób. Poczekaj chwilę i spróbuj ponownie.',
    },
    missing: {
        seeAll: 'Zobacz wszystko',
        text: 'Ta strona nie istnieje albo się przeniosła. Poszukaj dania lub wybierz kategorię.',
        title: 'Ta strona się skończyła',
    },
    newsletter: {
        again: 'Zapisz się ponownie',
        done: {
            text: 'Miło, że jesteś z nami! Od teraz będziesz dostawać nasz newsletter. Wypisać się możesz zawsze, na dole każdego e-maila.',
            title: 'Zapisano cię',
        },
        failed: {
            text: 'Ten link wygasł albo został już użyty. Zapisz się ponownie na dole tej strony.',
            title: 'Nie udało się zapisać',
        },
        trail: 'Newsletter',
        waiting: {
            text: 'Nie udało się teraz dokończyć zapisu. Kliknij link w e-mailu ponownie za kilka minut.',
            title: 'Chwila cierpliwości',
        },
    },
    orderFood: 'Zamów jedzenie',
    ourPackages: 'Zobacz nasze zestawy',
    ownData: {
        busy: 'Chwileczkę',
        deadLink:
            'Ten link już nie działa. Poproś o swoje dane ponownie na swoim koncie.',
        fileName: 'moje-dane',
        machine: 'Jako plik danych (JSON)',
        readable: 'Pobierz dane',
        saved: 'Gotowe. Plik jest w pobranych.',
        text: 'Tutaj pobierzesz kopię swoich danych. Możesz to robić przez 7 dni, ile razy chcesz. Przechowuj plik w bezpiecznym miejscu. Plik z danymi pozwala innemu programowi wczytać twoje dane.',
        title: 'Moje dane',
        wrongLink:
            'Ten link jest niepoprawny. Poproś o swoje dane ponownie na swoim koncie.',
    },
    packages: {
        googleText:
            'Zestawy w [winkel]: pizza, döner, kapsalon i przekąski razem taniej. Zamów i odbierz na ciepło: [plaats].',
        name: 'Zestawy',
        question: 'Na co masz ochotę?',
        text: 'Pizza, döner, kapsalon, przekąski i napoje w jednym korzystnym zamówieniu: od posiłku dla siebie po zestaw dla całej rodziny. Skomponuj swój zestaw i odbierz go na ciepło: [plaats].',
        title: 'Zestawy i menu',
    },
    password: {
        field: 'Hasło',
        open: 'Otwórz stronę',
        text: 'Wpisz hasło, aby otworzyć stronę.',
        title: 'Ta strona jest chroniona',
        trail: 'Strona chroniona',
        wait: 'Za dużo prób.\nSpróbuj ponownie za {count, plural, one {{count} minutę} few {{count} minuty} many {{count} minut} other {{count} minuty}}.',
        wrong: 'To hasło się nie zgadza.\nSpróbuj ponownie.',
    },
    shop: 'Sklep',
    stop: {
        button: 'Wypisz się',
        failed: {
            text: 'Ten link do wypisania nie działa. Skontaktuj się z nami, a zrobimy to za ciebie.',
            title: 'Nie udało się wypisać',
        },
        page: 'Wypisz się',
        reminder: {
            asking: {
                text: 'Nie chcesz dostawać od nas przypomnień o odbiorze? Inne wiadomości o zamówieniach będą nadal przychodzić.',
                title: 'Koniec przypomnień o odbiorze?',
            },
            done: {
                text: 'Nie będziemy wysyłać ci przypomnień o odbiorze. Inne wiadomości o zamówieniach będą nadal przychodzić.',
                title: 'Wypisano cię',
            },
        },
        review: {
            asking: {
                text: 'Nie chcesz dostawać od nas próśb o opinię? Wiadomości o zamówieniach będą nadal przychodzić.',
                title: 'Koniec próśb o opinię?',
            },
            done: {
                text: 'Nie będziemy wysyłać ci próśb o opinię. Wiadomości o zamówieniach będą nadal przychodzić.',
                title: 'Wypisano cię',
            },
        },
    },
    table: 'Tabela',
    tableOf: 'Tabela: {title}',
    usual: {
        allArticles: 'Wszystkie artykuły',
        articles: 'Z naszego poradnika',
        cart: 'Koszyk',
        checkout: 'Kasa',
        facts: 'Informacje praktyczne',
        welcome: 'Witaj w Mino',
    },
};
