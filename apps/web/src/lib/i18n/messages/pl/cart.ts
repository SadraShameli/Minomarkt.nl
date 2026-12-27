import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: 'Dodano ponownie: {count, plural, one {{count} produkt} few {{count} produkty} many {{count} produktów} other {{count} produktu}}.',
        apart: '{name}: produkty są w koszyku osobno, bez rabatu za zestaw.',
        notAdded: '{name}: nie dodano.',
        notAsPackage: '{name}: nie można dodać jako zestawu.',
        nothing:
            'Nie udało się ponownie dodać żadnego produktu z tego zamówienia.',
        notPossible: 'Nie udało się powtórzyć tego zamówienia.',
        seeDish: 'Zobacz: {name}',
        seePackage: 'Zobacz zestaw',
        skipped:
            'Niektórych produktów teraz nie ma, więc je pominęliśmy: {names}',
    },
    count: '<number>{count}</number> {count, plural, one {produkt} few {produkty} many {produktów} other {produktu}}',
    coupon: {
        apply: 'Zastosuj',
        label: 'Kod rabatowy',
        missing: 'Wpisz kod rabatowy.',
    },
    couponFor:
        'Kod rabatowy {code} ({pieces, plural, one {{pieces} produkt} few {{pieces} produkty} many {{pieces} produktów} other {{pieces} produktu}})',
    dish: 'Danie',
    empty: {
        button: 'Zamów jedzenie',
        text: 'Wybierz coś pysznego z naszych dań.',
    },
    extras: 'Pasuje do tego',
    favourites: 'Ulubione dania',
    goOn: 'Wróć do menu',
    line: {
        amount: '{name}: ilość',
        change: 'Zmień',
        changeName: 'Zmień: {name}',
        pickupOn: 'Odbiór: {day}',
        pieces: 'Ilość: {pieces}',
        remove: 'Usuń: {name}',
        removePackage: 'Usuń zestaw: {name}',
        saving: 'Oszczędzasz <sum>{amount}</sum>',
    },
    notices: {
        points: 'Liczba Twoich punktów Mino się zmieniła. Sprawdź swój rabat.',
        unpaid: 'To zamówienie nie jest jeszcze opłacone.',
    },
    overview: {
        checkOut: 'Do kasy',
        firstPickup: 'Najbliższy odbiór: {day} · {time}',
        noServiceCosts: 'Bez opłaty serwisowej przy odbiorze',
        noTimes: 'Brak wolnych godzin. <link>Skontaktuj się z nami.</link>',
        title: 'Podsumowanie',
    },
    packages: 'Zobacz nasze zestawy',
    placed: 'Zobacz zamówienie',
    points: {
        guest: 'Z kontem zbierasz punkty Mino przy każdym zamówieniu.',
        guestEarns:
            'Z kontem zbierzesz za to zamówienie <points>{earned}</points> {earned, plural, one {punkt Mino} few {punkty Mino} many {punktów Mino} other {punktu Mino}} (<sum>{amount}</sum>).',
        memberEarns:
            'Za to zamówienie zbierzesz <points>{earned}</points> {earned, plural, one {punkt Mino} few {punkty Mino} many {punktów Mino} other {punktu Mino}} (<sum>{amount}</sum>).',
        needed: 'Jeszcze <points>{needed}</points> {needed, plural, one {punkt} few {punkty} many {punktów} other {punktu}} do rabatu <sum>{amount}</sum>',
        progress: 'Postęp do rabatu za punkty Mino',
        progressValue:
            '{balance} z {goal} {goal, plural, one {punktu} few {punktów} many {punktów} other {punktu}}',
        signIn: 'Zaloguj się lub załóż konto',
        spend: 'Wymień punkty',
        spendable:
            'Masz {balance} {balance, plural, one {punkt Mino} few {punkty Mino} many {punktów Mino} other {punktu Mino}}. Wykorzystaj saldo, aby uzyskać rabat <sum>{amount}</sum>.',
    },
    retry: 'Spróbuj ponownie',
    updated:
        'Koszyk zaktualizowany: {count, plural, one {{count} produkt} few {{count} produkty} many {{count} produktów} other {{count} produktu}}, razem {total}',
    welcome: {
        applied: 'Rabat powitalny jest już w Twoim koszyku.',
        available: 'Naliczy się w koszyku automatycznie.',
        conditions: {
            first: 'Na Twoje pierwsze zamówienie online w Mino.',
            last: 'Tylko przy zamówieniu online z odbiorem, nie łączy się z innymi kodami.',
            minimum: 'Przy zakupie produktów za co najmniej {amount}.',
            until: 'Ważny do {date} włącznie.',
        },
        copied: 'Skopiowano',
        copy: 'Kopiuj',
        discount: 'rabatu',
        label: '{amount} rabatu',
        orCode: 'Albo użyj kodu',
        order: 'Wybierz dania',
        selected: 'Zaznaczono',
        title: 'Witaj w Mino',
        toCart: 'Zobacz koszyk',
        used: 'Rabat powitalny jest tylko na pierwsze zamówienie online.',
    },
};
