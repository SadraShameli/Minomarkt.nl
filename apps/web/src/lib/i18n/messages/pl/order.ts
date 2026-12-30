import type { Translated } from '@minomarkt/shared/translated';

import type { order as source } from '~/lib/i18n/messages/nl/order';

export const order: Translated<typeof source> = {
    actions: {
        again: 'Zamów ponownie',
        cancel: 'Anuluj zamówienie',
        cashOrOther: 'Zapłać gotówką lub inaczej',
        change: 'Zmień zamówienie',
        contact: 'Kontakt',
        continuePaying: 'Wróć do płatności',
        keepShopping: 'Wróć do menu',
        myOrders: 'Zobacz moje zamówienia',
        otherWay: 'Inna metoda płatności',
        payAgain: 'Zapłać ponownie',
        payDifference: 'Zapłać teraz',
        payOnline: 'Zapłać teraz online',
        refresh: 'Odśwież stronę',
        review: 'Oceń nas w Google',
        signIn: 'Zaloguj się lub załóż konto',
        tryAgain: 'Spróbuj ponownie',
    },
    cards: {
        collector: 'Kto odbiera',
        keepLink: 'Zachowaj swój link',
        note: 'Uwagi',
        onward: 'Masz ochotę na coś jeszcze?',
        onwardText:
            'Zobacz swoje zamówienia lub sprawdź, co jeszcze przygotowujemy.',
        onwardTextGuest: 'Sprawdź, co jeszcze dla Ciebie przygotowujemy.',
        order: 'Twoje zamówienie',
        parking: 'Parking jest bezpłatny: {place}.',
    },
    extras: {
        chargeback: 'Twój bank cofnął płatność. Zadzwoń do nas: {phone}.',
        difference: '{difference}. Możesz też zapłacić przy odbiorze.',
        differenceAmount: 'Do zapłaty: {amount}',
        onlineFailed:
            'Płatność online się nie udała. Zapłać {amount} przy odbiorze albo spróbuj ponownie.',
        onlineOpen:
            'Płatność online jeszcze trwa. Jeśli się nie uda, zapłacisz przy odbiorze.',
        paidTwice: 'Nadpłata wyniosła {amount}. Już ją odesłaliśmy.',
        paidTwiceStillOwed: 'Nadpłata wyniosła {amount}. Zwrócimy Ci tę kwotę.',
        pointsEarned:
            'Za to zamówienie masz {count, plural, one {{count} punkt Mino} few {{count} punkty Mino} many {{count} punktów Mino} other {{count} punktu Mino}}.',
        pointsExpected:
            'Po odbiorze zamówienia dostaniesz {count, plural, one {{count} punkt Mino} few {{count} punkty Mino} many {{count} punktów Mino} other {{count} punktu Mino}}.',
        pointsGivenBack:
            '{count, plural, one {Oddaliśmy Ci {count} wykorzystany punkt Mino.} few {Oddaliśmy Ci {count} wykorzystane punkty Mino.} many {Oddaliśmy Ci {count} wykorzystanych punktów Mino.} other {Oddaliśmy Ci {count} wykorzystanego punktu Mino.}}',
        pointsInvitation: 'Z kontem zbierasz punkty Mino za każde zamówienie.',
        pointsTakenOff:
            '{count, plural, one {Cofnęliśmy {count} punkt Mino za to zamówienie.} few {Cofnęliśmy {count} punkty Mino za to zamówienie.} many {Cofnęliśmy {count} punktów Mino za to zamówienie.} other {Cofnęliśmy {count} punktu Mino za to zamówienie.}}',
        timeChanged: 'Zmienił się termin odbioru.',
    },
    facts: {
        chosenMoment: 'Wybrany termin odbioru',
        moment: 'Termin odbioru',
        number: 'Zamówienie',
        placedAt: 'Złożono',
    },
    hidden: {
        noAccess:
            'Użyj linku z potwierdzenia zamówienia. Nie masz go? Skontaktuj się z nami i przygotuj numer zamówienia.',
        outOfReach:
            'Nie możemy teraz pokazać Twojego zamówienia. Spróbuj ponownie za kilka minut. Zamówienie pozostaje ważne.',
        title: 'Nie widać zamówienia',
    },
    keep: {
        copied: 'Skopiowano',
        copy: 'Kopiuj link',
        selected: 'Zaznaczono',
        text: 'Nie wyślemy Ci potwierdzenia. Pod tym linkiem zawsze sprawdzisz, co z Twoim zamówieniem. Zachowaj go i nie udostępniaj: kto ma link, ten widzi zamówienie. Jeśli coś się zmieni, damy Ci znać.',
    },
    pay: {
        button: {
            cash: 'Zamawiam i płacę przy odbiorze',
            confirm: 'Potwierdź zamówienie',
            free: 'Złóż zamówienie',
            now: 'Zapłać teraz',
            online: 'Zamawiam i płacę',
        },
        card: {
            check: 'Sprawdź dane karty i spróbuj ponownie.',
            checkField: 'Sprawdź to pole.',
            code: 'CVC/CVV',
            expiry: 'Data ważności (MM / RR)',
            holder: 'Imię i nazwisko na karcie',
            notPossible:
                'Płatność kartą teraz nie działa. Wybierz inną metodę.',
            number: 'Numer karty',
            safe: 'Bezpieczna płatność przez Mollie',
        },
        choice: 'Metoda płatności',
        needsScripts:
            'Do płatności ta strona potrzebuje JavaScriptu. Włącz go albo zadzwoń: {phone}.',
        none: 'Brak dostępnych metod płatności. Skontaktuj się z nami lub spróbuj później.',
        privacy:
            'Przechodząc dalej, akceptujesz naszą <link>politykę prywatności</link>.',
        recovery: 'Strona płatności się nie otwiera? Zobacz zamówienie',
        sentence: {
            applepay: 'przez Apple Pay',
            bancontact: 'przez Bancontact',
            cash: 'gotówką przy odbiorze',
            creditcard: 'kartą',
            googlepay: 'przez Google Pay',
            ideal: 'przez iDEAL lub Wero',
            paypal: 'przez PayPal',
        },
        title: 'Dokończ płatność',
        total: 'Razem z VAT',
        unsure: 'Coś poszło nie tak. Zanim zapłacisz ponownie, sprawdź, czy pieniądze nie zostały już pobrane.',
        ways: {
            card: 'Karta',
            cash: 'Gotówka przy odbiorze',
        },
    },
    press: {
        bankChecks:
            'Płatność jest jeszcze sprawdzana. Poczekaj chwilę albo najpierw anuluj.',
        changed:
            'Poprzednie zamówienie zostało anulowane. Aby zamówić, przejdź ponownie do kasy.',
    },
    questions: {
        cancel: {
            text: 'Nie przygotujemy zamówienia, a Twój termin odbioru się zwolni.',
            title: 'Anulować zamówienie?',
            yes: 'Anuluj zamówienie',
        },
    },
    receipts: {
        invoice: 'Zobacz fakturę',
        newTab: '(PDF, otwiera się w nowej karcie)',
        receipt: 'Zobacz paragon',
        refund: 'Zobacz potwierdzenie zwrotu',
    },
    refunds: {
        difference: 'Zwrócona różnica po zmianie',
        differenceOnItsWay: 'Zwrot różnicy po zmianie zamówienia jest w drodze',
        done: 'Zwrócono',
        left: 'Razem po zwrocie',
        onItsWay: 'Zwrot w drodze',
        owed: 'Jeszcze Ci zwrócimy',
        removed: '{name} (usunięto z zamówienia)',
    },
    steps: {
        done: 'Gotowe',
        label: 'Status Twojego zamówienia',
        pickedUp: 'Odebrane',
        preparing: 'W przygotowaniu',
        ready: 'Gotowe do odbioru',
        received: 'Przyjęte',
    },
    texts: {
        bankChecks:
            'Termin odbioru minął, a płatność nie została potwierdzona. Pobrano pieniądze? Zadzwoń: {phone}. Jeśli nie, zamów ponownie.',
        beingMade: 'Przygotowujemy płatność. To potrwa kilka sekund.',
        cancelled:
            'Nie przygotujemy tego zamówienia. To samo zamówienie złożysz ponownie jednym kliknięciem.',
        cancelRequested:
            'Nie przygotujemy tego zamówienia. Zajmujemy się zwrotem pieniędzy. Masz pytania? Zadzwoń: {phone}.',
        confirmedByMail: 'Potwierdzenie przyjdzie e-mailem.',
        confirmedBySms: 'Dostaniesz SMS z linkiem do tej strony.',
        failed: 'Zamówienie nie jest jeszcze opłacone, więc go nie przygotowujemy.',
        goneCoupon:
            'Nie można zapłacić: Twój kod rabatowy nie jest już dostępny. Zamów ponownie.',
        goneDish:
            'Nie można zapłacić: jedno z dań nie jest już dostępne. Zamów ponownie.',
        gonePoints:
            'Nie można zapłacić: Twoje punkty nie są już dostępne. Zamów ponownie.',
        held: 'Trzymamy Twój termin odbioru do {time}.',
        justPaid: 'Płatność zrobiona przed chwilą? Poczekaj moment.',
        moneyBack: 'Kwota za to zamówienie została zwrócona.',
        moneyOnItsWay:
            'Nie przygotujemy tego zamówienia. Zwrócimy Ci {amount}. Pieniądze są zwykle na koncie w ciągu kilku dni roboczych.',
        notConfirmed:
            'Nie dostaniesz potwierdzenia. Ta strona jest Twoim dowodem, więc zachowaj link.',
        notPickedUp:
            'To zamówienie nie zostało odebrane. Masz pytania? Zadzwoń: {phone}.',
        notStarted:
            'Nie udało się rozpocząć płatności. Spróbuj ponownie albo wybierz inną metodę. Jeśli to nie pomoże, skontaktuj się z nami.',
        open: 'Gdy tylko dotrze płatność, potwierdzimy zamówienie na tej stronie.',
        openByMail:
            'Gdy tylko dotrze płatność, wyślemy potwierdzenie e-mailem. Zwykle trwa to niecałą minutę.',
        paidAfterTime:
            'Płatność dotarła, ale termin odbioru już minął. Zadzwoń pod numer {phone}, a ustalimy nowy termin.',
        paidWhenFull:
            'Płatność dotarła, ale w międzyczasie zabrakło miejsc na wybraną godzinę odbioru. Zadzwonimy, żeby ustalić inny. Wolisz zwrot pieniędzy? Zadzwoń: {phone}.',
        payAtPickup: 'Zapłacisz {amount} przy odbiorze zamówienia.',
        payCash: 'Możesz zapłacić gotówką przy odbiorze.',
        payOn: 'Możesz teraz dokończyć płatność.',
        payOnOrCash: 'Dokończ płatność albo wybierz gotówkę przy odbiorze.',
        pickedUp: 'Smacznego!',
        preparing: 'Przygotowujemy Twoje zamówienie.',
        ready: 'Dobra wiadomość: Twoje zamówienie jest gotowe do odbioru. Czekamy na Ciebie!',
        received: 'Mamy Twoje zamówienie i bierzemy się do pracy.',
        refundFailed:
            'Zwrot pieniędzy jeszcze się nie udał. Pracujemy nad tym. Masz pytania? Zadzwoń: {phone}.',
        stillFree:
            'Nie trzymamy już Twojego terminu odbioru, ale nadal jest wolny.',
        timeGone:
            'Nie można zapłacić: Twój termin odbioru jest niedostępny. Zamów ponownie i wybierz nowy. Już zapłacone? Najpierw zadzwoń: {phone}.',
        timeOver:
            'Nie można zapłacić: termin odbioru już minął. Zamów ponownie i wybierz nowy. Już zapłacone? Najpierw zadzwoń: {phone}.',
    },
    titles: {
        cancelled: 'Zamówienie anulowane',
        cancelling: 'Anulujemy zamówienie',
        failed: 'Płatność się nie udała',
        moneyBack: 'Pieniądze za zamówienie zwrócone',
        notConfirmed: 'Płatność niepotwierdzona',
        notPaid: 'Niezapłacone',
        notPickedUp: 'Nieodebrane',
        open: 'Czekamy na płatność',
        paymentReceived: 'Płatność przyjęta',
        pickedUp: 'Odebrane',
        placed: 'Zamówienie złożone!',
        ready: 'Gotowe do odbioru',
        waiting: 'Czekamy na płatność',
    },
};
