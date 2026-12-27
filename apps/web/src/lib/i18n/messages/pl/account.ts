import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'Nowy adres',
        back: 'Wróć do adresów',
        cancel: 'Anuluj',
        default: 'Domyślny',
        defaultChanged: 'Zmieniono adres domyślny.',
        edit: 'Edytuj',
        editNamed: 'Edytuj adres: {name}',
        editTitle: 'Edytuj adres',
        empty: 'Nie masz jeszcze adresów',
        errors: {
            noNumber: 'Brakuje numeru domu.',
            phone: 'Podaj prawidłowy numer telefonu.',
            postcode: 'Podaj kod pocztowy w formacie 1234 AB.',
        },
        labels: {
            address_1: 'Ulica',
            address_2: 'Numer domu z rozszerzeniem',
            address_name: 'Nazwa (np. Dom, Praca)',
            city: 'Miejscowość',
            company: 'Firma',
            first_name: 'Imię',
            last_name: 'Nazwisko',
            phone: 'Telefon',
            postal_code: 'Kod pocztowy',
        },
        makeDefault: 'Ustaw jako domyślny',
        makeDefaultNamed: 'Ustaw {name} jako adres domyślny',
        remove: 'Usuń',
        removed: 'Adres usunięty.',
        removeNamed: 'Usuń adres: {name}',
        removeQuestion: 'Usunąć adres?',
        save: 'Zapisz adres',
        saveChanges: 'Zapisz zmiany',
        saved: 'Adres zapisany.',
        title: 'Moje adresy',
        useAsDefault: 'Użyj jako adresu domyślnego',
        why: 'Zapisz kilka adresów, aby szybciej zamawiać.',
    },
    allergens: {
        consent:
            'Tak, zapiszcie moje alergeny. To dane o zdrowiu. Używamy ich wyłącznie do ostrzegania Cię o alergenach w daniach i zamówieniach.',
        consentMissing:
            'Najpierw wyraź zgodę, inaczej nie możemy zapisać Twoich alergenów.',
        kept: 'Twoje alergeny pozostają zapisane.',
        no: 'Nie, usuńcie je',
        question:
            'Na Twojej liście alergenów są już: {names}. Ostrzegamy Cię, gdy danie zawiera któryś z nich. To dane o zdrowiu, dlatego prosimy o Twoją zgodę. Możesz ją w każdej chwili wycofać w preferencjach.',
        questionTitle: 'Czy możemy zapisać Twoje alergeny?',
        removed:
            'Twoje alergeny zostały usunięte. Nie będziemy Cię już ostrzegać.',
        save: 'Zapisz alergeny',
        saved: 'Twoje alergeny zostały zapisane.',
        signedOut: 'Sesja wygasła. Zaloguj się ponownie i spróbuj jeszcze raz.',
        text: 'Zaznacz alergeny, których mamy unikać, gdy polecamy Ci dania i realizujemy Twoje zamówienia.',
        title: 'Alergie',
        withdraw: 'Wycofaj zgodę',
        yes: 'Tak, zapiszcie',
    },
    claim: {
        add: 'Dodaj do mojego konta',
        added: '{count, plural, one {{count} wcześniejsze zamówienie dodaliśmy do Twojego konta.} few {{count} wcześniejsze zamówienia dodaliśmy do Twojego konta.} many {{count} wcześniejszych zamówień dodaliśmy do Twojego konta.} other {{count} wcześniejszego zamówienia dodaliśmy do Twojego konta.}}',
        found: 'Mamy wcześniejsze zamówienia z Twoim adresem e-mail, których nie ma jeszcze na Twoim koncie.',
        linkSent:
            'Kliknij link w e-mailu, aby przejść dalej. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
        morePending:
            '{count, plural, one {Po odbiorze dopiszemy jeszcze {count} punkt Mino.} few {Po odbiorze dopiszemy jeszcze {count} punkty Mino.} many {Po odbiorze dopiszemy jeszcze {count} punktów Mino.} other {Po odbiorze dopiszemy jeszcze {count} punktu Mino.}}',
        notConfirmed:
            'Potwierdź adres e-mail, aby dodać wcześniejsze zamówienia.',
        nothingLeft: 'Twoje wcześniejsze zamówienia są już na koncie.',
        pending:
            '{count, plural, one {Po odbiorze dopiszemy {count} punkt Mino.} few {Po odbiorze dopiszemy {count} punkty Mino.} many {Po odbiorze dopiszemy {count} punktów Mino.} other {Po odbiorze dopiszemy {count} punktu Mino.}}',
        received:
            '{count, plural, one {Dopisaliśmy Ci {count} punkt Mino.} few {Dopisaliśmy Ci {count} punkty Mino.} many {Dopisaliśmy Ci {count} punktów Mino.} other {Dopisaliśmy Ci {count} punktu Mino.}}',
        sendLink: 'Wyślij link',
    },
    details: {
        currentPassword: 'Obecne hasło',
        currentPasswordHint: 'Potrzebne tylko przy zmianie adresu e-mail.',
        defaultAddress: {
            text: 'Przy składaniu zamówienia ten adres pojawi się automatycznie. Możesz też zostawić to pole puste.',
            title: 'Adres domyślny',
        },
        google: {
            connect: 'Połącz',
            connected: 'Konto Google połączone.',
            connectLabel: 'Połącz konto Google',
            disconnect: 'Odłącz',
            disconnected: 'Konto Google odłączone.',
            disconnectLabel: 'Odłącz konto Google',
            isConnected: 'Połączone z Twoim kontem.',
            isNotConnected: 'Jeszcze niepołączone z Twoim kontem.',
            title: 'Logowanie przez Google',
        },
        names: {
            displayName: 'Nazwa wyświetlana',
            firstName: 'Imię',
            lastName: 'Nazwisko',
        },
        noConfirmation:
            'Nie udało się wysłać e-maila z potwierdzeniem. Twój adres e-mail nie został zmieniony. Spróbuj później.',
        password: {
            change: 'Zmień hasło',
            first: 'Ustaw hasło',
            firstText:
                'Nie masz jeszcze własnego hasła. Poproś o link, aby je ustawić.',
            forgotten: 'Nie pamiętasz hasła? Wyślij link e-mailem',
            linkSent:
                'Kliknij link w e-mailu, aby ustawić hasło. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
            linkSentBefore:
                'Prośba o link została wysłana przed chwilą. Poczekaj moment, zanim poprosisz o nowy.',
            sendLink: 'Wyślij link',
        },
        passwordForEmail: 'Podaj obecne hasło, aby zmienić adres e-mail.',
        save: 'Zapisz zmiany',
        saved: 'Twoje dane zostały zapisane.',
        savedConfirmEmail:
            'Twoje dane zostały zapisane. Kliknij link w e-mailu wysłanym na {email}, aby potwierdzić nowy adres. Do tego czasu obowiązuje stary. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
        text: 'Zaktualizuj swoje imię i adres e-mail.',
        title: 'Konto',
    },
    frame: {
        alreadySignedOut:
            'Twoje konto było tu już wylogowane. Teraz zalogowane jest inne konto.',
        everything: 'Wszystko',
        kind: 'Rodzaj',
        navigation: {
            details: 'Dane',
            label: 'Menu konta',
            orders: 'Zamówienia',
            overview: 'Przegląd',
            points: 'Punkty Mino',
            pointsShort: 'Punkty',
            saved: 'Ulubione',
        },
        order: 'Zamów jedzenie',
        otherFilter: 'Wybierz inny filtr.',
        otherWord: 'Spróbuj innego słowa.',
        otherWordOrFilter: 'Spróbuj innego słowa lub wyczyść filtry.',
        retry: 'Spróbuj ponownie',
        signOut: 'Wyloguj się',
        tabs: {
            addresses: 'Adresy',
            details: 'Konto',
            label: 'Moje dane',
            preferences: 'Preferencje',
        },
        titles: {
            account: 'Moje konto',
            details: 'Moje dane',
            order: 'Szczegóły zamówienia',
            orders: 'Moje zamówienia',
            points: 'Punkty Mino',
            saved: 'Ulubione',
        },
    },
    orderAgain: {
        text: 'Wkładamy dania do Twojego koszyka.',
        title: 'Zamów ponownie',
    },
    orders: {
        actions: {
            again: 'Zamów znowu',
            follow: 'Śledź zamówienie',
            followShort: 'Śledź',
            look: 'Zobacz zamówienie',
            lookShort: 'Zobacz',
            pay: 'Zapłać teraz',
        },
        all: 'Zobacz wszystkie zamówienia',
        count: '{count, plural, one {{count} zamówienie} few {{count} zamówienia} many {{count} zamówień} other {{count} zamówienia}}',
        details: {
            collector: 'Odbiera',
            lines: 'Zamówienie',
            note: 'Uwagi',
            phone: 'Telefon',
            pickup: 'Dane odbioru',
            receipts: 'Paragony',
        },
        empty: 'Nie masz jeszcze zamówień',
        kinds: {
            cancelled: 'Anulowane',
            notPickedUp: 'Nieodebrane',
            open: 'W toku',
            pickedUp: 'Odebrane',
        },
        more: '{names} i jeszcze {count}',
        noneFound: 'Nie znaleziono zamówień',
        notFound: 'Nie znaleziono zamówienia',
        number: 'Zamówienie {number}',
        pages: 'Strony zamówień',
        pickupMoment: 'Termin odbioru:',
        products:
            '{count, plural, one {{count} produkt} few {{count} produkty} many {{count} produktów} other {{count} produktu}}',
        review: {
            text: 'Napisz opinię o swoim daniu.',
            title: 'Jak smakowało?',
        },
        search: 'Szukaj dania lub numeru',
        text: 'Zobacz swoje zamówienia i śledź ich status.',
        today: 'Dzisiaj',
    },
    overview: {
        again: 'Zamów to ponownie',
        greeting: 'Cześć, {name}',
        greetingWaiting: 'Cześć, <name></name>',
        missingPage: 'Tej strony nie ma. Oto przegląd Twojego konta.',
        ordered: 'Zamówiono {date}',
        pickup: 'Odbiór: {day}',
        recent: 'Ostatnie zamówienia',
        tiles: {
            addresses: 'Zapisane: {count}',
            details: 'Imię, adres e-mail i hasło',
            points: '{count, plural, one {{count} punkt Mino} few {{count} punkty Mino} many {{count} punktów Mino} other {{count} punktu Mino}}',
            pointsToGo:
                '{count, plural, one {Jeszcze {count} punkt do {reward} rabatu} few {Jeszcze {count} punkty do {reward} rabatu} many {Jeszcze {count} punktów do {reward} rabatu} other {Jeszcze {count} punktu do {reward} rabatu}}',
            pointsWorth: '{worth} do wykorzystania',
            preferences: 'Alergie i godzina odbioru',
            saved: '{count, plural, one {{count} zapisane danie} few {{count} zapisane dania} many {{count} zapisanych dań} other {{count} zapisanego dania}}',
        },
        title: 'Konto',
    },
    ownData: {
        cancel: 'Anuluj',
        copy: 'Poproś o kopię swoich danych',
        copyAsked:
            'Kliknij link w e-mailu, aby poprosić o kopię. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
        erase: 'Usuń konto',
        eraseAsked:
            'Usuniemy konto, dopiero gdy klikniesz link w e-mailu. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
        erased: 'Znikną Twoje adresy, ulubione dania, alergeny i punkty Mino. Tego nie można cofnąć.',
        eraseQuestion: 'Usunąć konto?',
        kept: 'Kwoty i dania z zamówień przechowujemy przez 7 lat do celów podatkowych, bez imienia, nazwiska i danych kontaktowych.',
        text: 'Możesz dostać kopię swoich danych albo usunąć konto. Potwierdzasz to linkiem w e-mailu.',
        title: 'Twoje dane',
        waitsForOrder:
            'Masz jeszcze zamówienie w toku. Usuniemy konto, gdy tylko się zakończy.',
    },
    points: {
        count: '{count, plural, one {{count} wpis} few {{count} wpisy} many {{count} wpisów} other {{count} wpisu}}',
        earning:
            'Zbierasz {rate} {count, plural, one {punkt} few {punkty} many {punktów} other {punktu}} za każde {euro}.',
        enough: 'Masz dość punktów na rabat. Wykorzystaj je przy zamówieniu.',
        enoughFor:
            'Możesz teraz wykorzystać {discount} rabatu przy zamówieniu.',
        expiresNext:
            '{count, plural, one {{count} punkt wygasa {date}.} few {{count} punkty wygasają {date}.} many {{count} punktów wygasa {date}.} other {{count} punktu wygasa {date}.}}',
        expiry: {
            inactivity:
                '{count, plural, one {Punkty wygasają po {count} dniu bez nowych punktów lub rabatu.} few {Punkty wygasają po {count} dniach bez nowych punktów lub rabatu.} many {Punkty wygasają po {count} dniach bez nowych punktów lub rabatu.} other {Punkty wygasają po {count} dnia bez nowych punktów lub rabatu.}}',
            never: 'Twoje punkty nie wygasają.',
            rolling:
                '{count, plural, one {Punkty wygasają {count} dzień po ich zebraniu.} few {Punkty wygasają {count} dni po ich zebraniu.} many {Punkty wygasają {count} dni po ich zebraniu.} other {Punkty wygasają {count} dnia po ich zebraniu.}}',
        },
        filters: {
            earned: 'Zebrane',
            redeemed: 'Wykorzystane',
        },
        history: 'Historia punktów',
        howItWorks: 'Jak zbierać punkty',
        kinds: {
            earned: 'Zebrane',
            expired: 'Wygasłe',
            manual: 'Korekta',
            pending: 'W drodze',
            redeemed: 'Wykorzystane',
            restored: 'Zwrócone',
            reversed: 'Cofnięte',
        },
        negative: 'Rozliczymy to z kolejnymi punktami.',
        none: 'Nie masz jeszcze żadnych punktów.',
        noneFound: 'Nie znaleziono wpisów',
        off: 'Zbieranie punktów Mino jest teraz wyłączone.',
        pages: 'Strony historii punktów',
        progress: 'Postęp do rabatu za punkty Mino',
        progressValue: '{balance} z {target} punktów',
        reversedWithOrder:
            'Jeśli zamówienie zostanie anulowane lub zwrócimy pieniądze, cofniemy też punkty.',
        steps: {
            collect: {
                text: 'Punkty dopiszemy po odbiorze.',
                title: 'Odbierz zamówienie',
            },
            earn: {
                deposit: 'Kaucja się nie liczy.',
                title: 'Zbieraj przy każdym zamówieniu',
            },
            redeem: {
                minimum:
                    '{count, plural, one {Rabat dostajesz od {count} punktu.} few {Rabat dostajesz od {count} punktów.} many {Rabat dostajesz od {count} punktów.} other {Rabat dostajesz od {count} punktu.}}',
                minimumReward:
                    '{count, plural, one {Od {count} punktu dostajesz {reward} rabatu.} few {Od {count} punktów dostajesz {reward} rabatu.} many {Od {count} punktów dostajesz {reward} rabatu.} other {Od {count} punktu dostajesz {reward} rabatu.}}',
                text: 'Wykorzystasz je przy zamówieniu.',
                title: 'Wymień je na rabat',
                worth: 'Każdy punkt jest wart {worth}.',
            },
        },
        table: {
            afterPickup: 'Dopiszemy po odbiorze',
            balance: 'Saldo',
            date: 'Data',
            order: 'Zamówienie',
            points: 'Punkty',
            value: 'Wartość',
            what: 'Opis',
        },
        toGo: '{count, plural, one {Jeszcze {count} punkt do rabatu.} few {Jeszcze {count} punkty do rabatu.} many {Jeszcze {count} punktów do rabatu.} other {Jeszcze {count} punktu do rabatu.}}',
        toGoReward:
            '{count, plural, one {Jeszcze {count} punkt do {reward} rabatu.} few {Jeszcze {count} punkty do {reward} rabatu.} many {Jeszcze {count} punktów do {reward} rabatu.} other {Jeszcze {count} punktu do {reward} rabatu.}}',
        toGoWaiting:
            'Brakujące punkty do rabatu <reward></reward>: <points></points>.',
        unit: '{count, plural, one {punkt} few {punkty} many {punktów} other {punktu}}',
        worth: 'Wartość {worth}',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'Promocje, nowe dania i oferty sezonowe.',
                title: 'Newsletter',
            },
            reminder: {
                text: 'Krótkie przypomnienie w dniu odbioru zamówienia.',
                title: 'Przypomnienie o odbiorze',
            },
            reviewRequest: {
                text: 'Po odbiorze zapytamy, jak smakowało.',
                title: 'Prośby o opinię',
            },
            title: 'Wiadomości',
        },
        pickupTime: {
            none: 'Bez preferencji',
            text: 'Przy zamówieniu wybierzemy tę godzinę, jeśli będzie wolna.',
            title: 'Ulubiona godzina odbioru',
        },
        save: 'Zapisz preferencje',
        saved: 'Preferencje zapisane.',
        savedNewsletterBusy:
            'Preferencje zapisane, oprócz newslettera. Dziś nie możemy już wysyłać e-maili z potwierdzeniem. Włącz newsletter ponownie jutro.',
        savedNewsletterFailed:
            'Preferencje zapisane, ale zapis do newslettera się nie udał. Spróbuj później.',
        savedNewsletterInvited:
            'Preferencje zapisane. Kliknij link w e-mailu, który do Ciebie wysyłamy, aby zapisać się do newslettera.',
    },
    saved: {
        empty: 'Lista ulubionych jest jeszcze pusta.',
        noneFound: 'Nie znaleziono dań',
        pages: 'Strony ulubionych',
        search: 'Szukaj w ulubionych',
        text: 'Zapisz ulubione dania, aby później szybko je znaleźć i zamówić.',
    },
};
