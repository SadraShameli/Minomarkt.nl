import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        code: {
            asking: {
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
        message: 'Napisz do nas',
        route: 'Dojazd',
    },
    cookies: {
        head: {
            name: 'Nazwa',
            period: 'Jak długo',
            purpose: 'Cel',
            sharing: 'Udostępnianie danych',
            title: 'Pliki cookie',
            use: 'Do czego służy',
        },
        nothingStored:
            'Ta usługa nie zapisuje plików cookie na naszej stronie.',
        notShared: 'Tych danych nie udostępniamy nikomu innemu.',
        periods: {
            browser: 'Do zamknięcia przeglądarki',
            cartOrTab: 'Aż dania będą w koszyku albo zamkniesz kartę',
            cleared: 'Dopóki ich nie usuniesz',
            customer:
                '14 dni z „Nie wylogowuj mnie”, w innym razie do zamknięcia przeglądarki, najwyżej 2 dni',
            day: '1 dzień',
            days10: '10 dni',
            days14: '14 dni',
            hour: '1 godzina',
            hourOrTab: '1 godzinę albo do zamknięcia karty',
            hours10: '10 godzin',
            link: 'Do użycia linku, najwyżej 1 godzinę',
            minutes10: '10 minut',
            minutes2: '2 minuty',
            minutes20: '20 minut',
            minutes30: '30 minut',
            months6: '6 miesięcy',
            orderOrTab: 'Do zamówienia lub zamknięcia karty',
            refusal: 'Do odmowy statystyk albo samodzielnego usunięcia',
            seen: 'Do wyświetlenia, najwyżej 10 minut',
            signedIn: 'Tak długo, jak trwa twoje logowanie',
            tab: 'Do zamknięcia karty',
            testOrder: '60 minut albo do złożenia zamówienia',
            year: '1 rok',
            years2: '2 lata',
        },
        purposes: {
            accountLink: 'Przechowuje link z e-maila, aż klikniesz przycisk',
            analyticsFlash:
                'Liczy logowanie, nowe konto, opinię lub ponowne zamówienie po przejściu na nową stronę',
            cart: 'Przechowuje twój koszyk',
            cartCount: 'Pokazuje, ile masz w koszyku',
            checkoutDraft: 'Przechowuje to, co wpisujesz przy kasie',
            choice: 'Pamięta twój wybór plików cookie',
            customer: 'Podtrzymuje twoje logowanie',
            dishPreview: 'Pokazuje danie przed publikacją',
            formDraft: 'Przechowuje to, co wpisujesz w formularzu na koncie',
            googleState:
                'Pilnuje, by nikt inny nie dokończył twojego logowania przez Google',
            joinPages: 'Łączy strony jednej wizyty',
            language: 'Pamięta wybrany język',
            map: 'Pamięta, że chcesz widzieć mapę',
            menuBoard: 'Pamięta twoje wybory na stronie Menu TV',
            messages:
                'Przenosi wiadomość na następną stronę, np. co zmieniło się w koszyku po zalogowaniu lub ponownym zamówieniu',
            orderAgain:
                'Pilnuje, by link do ponownego zamówienia zadziałał tylko raz',
            orderPass:
                'Pozwala właścicielowi złożyć jedno zamówienie testowe, gdy zamawianie jest wyłączone. Odwiedzający nie dostają tego pliku',
            origin: 'Pamięta, z jakiej strony do nas trafiasz',
            pagePassword: 'Pamięta, że podano hasło do chronionej strony',
            pagePreview: 'Pokazuje stronę przed publikacją',
            recording: 'Utrzymuje nagranie wizyty w całości',
            returning: 'Rozpoznaje powracającego odwiedzającego',
            searchChoice: 'Pamięta wybrany wynik wyszukiwania',
            searcher: 'Rozpoznaje osobę, która szuka',
            searchWord: 'Pamięta, przy jakim haśle wybrano wynik',
            signedIn: 'Pamięta o twoim zalogowaniu, bez danych o tobie',
            staff: 'Podtrzymuje logowanie pracownika',
            staffLanguage: 'Pamięta język panelu',
            staffLook: 'Pamięta język i kolory panelu',
            staffNotices:
                'Pamięta, które powiadomienia w panelu są przeczytane',
            staffReload: 'Zapobiega ciągłemu wczytywaniu panelu',
            staffState: 'Łączy logowanie z tą przeglądarką',
            staffTheme: 'Pamięta jasny lub ciemny wygląd panelu',
            toldCoupons:
                'Pamięta, o którym wygasłym kodzie rabatowym już wiesz po zalogowaniu',
            welcome:
                'Pamięta twoją wizytę na stronie powitalnej, dzięki czemu dostajesz rabat powitalny',
        },
        services: {
            ads: {
                name: 'Reklamy Google',
                use: 'Google może używać danych o twojej wizycie i zamówieniu, by tworzyć profil, dopasowywać do ciebie reklamy na innych stronach i mierzyć ich skuteczność. Na naszej stronie nie ma reklam. Rusza dopiero po twojej zgodzie.',
            },
            algolia: {
                name: 'Wyszukiwanie Algolia',
                use: 'Wyszukuje dania i strony, gdy wpisujesz hasło. Algolia dostaje wtedy twoje hasła i adres IP.',
            },
            algoliaMeasuring: {
                name: 'Statystyki Algolia',
                use: 'Mierzy, które wyniki są wybierane i jakie dania są potem zamawiane. Rusza dopiero po twojej zgodzie.',
            },
            analytics: {
                name: 'Google Analytics',
                use: 'Liczy odwiedzających i zamówienia. Działa, dopóki nie odmówisz.',
            },
            clarity: {
                name: 'Clarity',
                use: 'Pokazuje, jak odwiedzający korzystają ze strony. Rusza dopiero po twojej zgodzie.',
            },
            googleSignIn: {
                name: 'Logowanie przez Google',
                use: 'Przycisk do logowania kontem Google na stronach Konto i Kasa.',
            },
            maps: {
                name: 'Google Maps',
                use: 'Pokazuje mapę z naszym sklepem. Wczytuje się dopiero po twojej zgodzie albo gdy klikniesz Pokaż mapę. Google dostaje wtedy twój adres IP.',
            },
            mollie: {
                name: 'Mollie',
                use: 'Płatność przez iDEAL lub kartą. Pola karty pochodzą od Mollie i wczytują się dopiero, gdy wybierzesz kartę. Mollie dostaje wtedy twój adres IP.',
            },
            origin: {
                name: 'Skąd pochodzą zamówienia',
                use: 'Zapisuje przy zamówieniu, z jakiej strony do nas trafiasz. Działa, dopóki nie odmówisz.',
            },
            reviews: {
                name: 'Opinie klientów Google',
                use: 'Po zamówieniu pyta, czy Google może wysłać ci e-mail z prośbą o opinię. Rusza dopiero po twojej zgodzie.',
            },
            sentry: {
                name: 'Nagrania Sentry',
                use: 'Czasem nagrywa, jak działa strona, żebyśmy mogli znaleźć błędy. Cały tekst i wszystko, co wpisujesz, jest ukryte. Rusza dopiero po twojej zgodzie. Zgłoszenia błędów i pomiary szybkości mogą trafiać do Sentry także bez zgody. Co zawierają, przeczytasz w naszej polityce prywatności.',
            },
            shop: {
                name: 'Mino Grill & Toast',
                use: 'Koszyk, zamawianie, logowanie do konta i twój wybór plików cookie.',
            },
            staff: {
                name: 'Tylko dla pracowników',
                use: 'Logowanie i praca w panelu. Odwiedzający nie dostają tych plików cookie.',
            },
            tagManager: {
                name: 'Google Tag Manager',
                use: 'Uruchamia Google Analytics i Clarity oraz przekazuje Google twój wybór plików cookie. Wczytuje się od pierwszej wizyty, dopóki nie odmówisz statystyk i marketingu. Google dostaje wtedy twój adres IP i dane przeglądarki.',
            },
        },
        sharedWith: 'Te dane trafiają do {company}.',
    },
    facts: {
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
        },
    },
    orderFood: 'Zamów jedzenie',
    ourPackages: 'Zobacz nasze zestawy',
    ownData: {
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
    receipt: {
        notFound: 'Nie możemy znaleźć tego paragonu.',
        notMade: 'Nie można teraz utworzyć paragonu. Spróbuj za moment.',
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
    titles: {
        order: 'Twoje zamówienie',
        payment: 'Dokończ płatność',
    },
    usual: {
        allArticles: 'Wszystkie artykuły',
        articles: 'Z naszego poradnika',
        cart: 'Koszyk',
        checkout: 'Kasa',
        facts: 'Informacje praktyczne',
        welcome: 'Witaj w Mino',
    },
};
