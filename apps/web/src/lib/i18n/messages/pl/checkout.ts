import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Nic nie zostało jeszcze zamówione. Zgadza się?',
        gone: 'Usunięto',
        leave: 'Wróć do zamówienia',
        now: 'Teraz:',
        was: 'Wcześniej:',
    },
    collect:
        'Rozumiem, że zamówienie odbieram osobiście. Nie dowozimy. Składając zamówienie, akceptujesz naszą <link>politykę prywatności</link>.',
    details: {
        addresses: 'Wybierz zapisany adres',
        confirmation: 'Potwierdzenie wyślemy na <email>{email}</email>.',
        firstName: 'Imię',
        lastName: 'Nazwisko',
        news: 'Wiadomości o zamówieniu wyślemy na <email>{email}</email>.',
        otherAddress: 'Inny adres',
        title: 'Twoje dane',
    },
    empty: 'Najpierw dodaj coś do koszyka, a potem przejdź do kasy.',
    noAnswer: {
        cash: 'Coś poszło nie tak. Spróbuj ponownie. Nie wiesz, czy zamówienie do nas dotarło? Zadzwoń.',
        online: 'Coś poszło nie tak. Zanim zamówisz ponownie, sprawdź, czy pieniądze nie zostały już pobrane.',
    },
    orders: 'Do Twoich zamówień',
    payment: 'Płatność',
    pickup: {
        day: 'Data',
        full: '{time} (brak miejsc)',
        gone: 'Godzina odbioru {time} jest już niedostępna. Wybierz inną.',
        note: 'Uwagi',
        noteExample: 'Np. bez tłuszczu, grubo mielone itp.',
        noTimes:
            'Nie ma teraz wolnych godzin odbioru. <link>Skontaktuj się z nami.</link>',
        preorder:
            'W zamówieniu jest danie na konkretny dzień. Odbiór tylko: {day}.',
        time: 'Godzina',
        timeChoice: 'Wybierz godzinę',
        title: 'Odbiór',
    },
    pickupWindow:
        'Przy kasie wybierasz godzinę odbioru: co {slot, plural, one {{slot} minutę} few {{slot} minuty} many {{slot} minut} other {{slot} minuty}}, najwcześniej {lead, plural, one {{lead} minutę} few {{lead} minuty} many {{lead} minut} other {{lead} minuty}} po zamówieniu, z wyprzedzeniem do: {days, plural, one {{days} dzień} few {{days} dni} many {{days} dni} other {{days} dnia}}.',
    pointsGone:
        'Liczba Twoich punktów Mino właśnie się zmieniła i nie wystarcza na ten rabat. Usunęliśmy rabat: sprawdź sumę i zamów ponownie.',
    steps: {
        details: 'Dane',
        filled: 'wypełnione',
        label: 'Kroki',
        pickup: 'Odbiór',
    },
    summary: {
        change: 'Zmień koszyk',
        hide: 'Ukryj produkty',
        show: 'Pokaż produkty',
        title: 'Twoje zamówienie',
    },
    testOrder: {
        button: 'Do dań',
        text: 'Możesz teraz złożyć jedno zamówienie testowe.',
        title: 'Zamówienie testowe',
    },
    title: 'Kasa',
};
