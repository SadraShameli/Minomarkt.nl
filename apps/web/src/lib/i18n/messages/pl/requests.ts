import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'Wpisz datę w formacie dd/mm/rrrr.',
        dateTooEarly: 'Wybierz jutro lub późniejszą datę.',
        email: 'Wpisz poprawny adres e-mail.',
        emailTooLong:
            'Ten adres e-mail jest za długi. Maksymalna liczba znaków: {maximum}.',
        number: 'Wpisz liczbę od 1 wzwyż.',
        phone: 'Wpisz poprawny numer telefonu.',
        required: 'Pole „{field}” jest wymagane.',
        tooLong: 'Maksymalna liczba znaków: {maximum}.',
    },
    fields: {
        date: 'Data',
        email: 'Adres e-mail',
        message: 'Wiadomość',
        name: 'Imię',
        people: 'Liczba osób',
        phone: 'Telefon',
        wishes: 'Życzenia',
    },
    hints: {
        date: 'dd/mm/rrrr',
        email: 'Twój adres e-mail',
        wishes: 'Np. godzina, dania, alergie',
    },
    privacy:
        'Twoich danych używamy tylko do kontaktu. Zobacz naszą <link>politykę prywatności</link>.',
    refused: {
        notSent: 'Nie udało się wysłać. Spróbuj ponownie albo zadzwoń do nas.',
        signupCancelled:
            'Twój zapis nie doszedł do skutku. Napisz lub zadzwoń, jeśli chcesz się zapisać.',
        signupFailed: 'Nie udało się zapisać. Spróbuj ponownie później.',
        tooMany: 'Za dużo prób. Spróbuj ponownie później.',
    },
    send: {
        catering: 'Wyślij zapytanie',
        contact: 'Wyślij',
        newsletter: 'Zapisz się',
    },
    thanks: {
        catering: 'Zadzwonimy najszybciej, jak się da.',
        contact: 'Odezwiemy się najszybciej, jak się da.',
        newsletter:
            'Prawie gotowe! Kliknij link w e-mailu, który do Ciebie wysyłamy. Jesteś już na liście? Wtedy e-mail nie przyjdzie i nic nie musisz robić.',
        title: 'Dziękujemy!',
        waiting:
            'Mamy Twoje zgłoszenie. E-mail z linkiem do potwierdzenia przyjdzie później. Jeśli mamy dużo zgłoszeń, może dotrzeć dopiero jutro.',
    },
};
