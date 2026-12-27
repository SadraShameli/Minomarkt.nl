import type { Translated } from '@minomarkt/shared/translated';

import type { link as source } from '~/lib/i18n/messages/nl/link';

export const link: Translated<typeof source> = {
    dead: {
        addressChange:
            'Ten link nie działa. Podaj ponownie swój nowy adres e-mail.',
        addressChangeUsed:
            'Ten link został już użyty. Swój adres e-mail znajdziesz w swoich danych.',
        addressUndo:
            'Ten link nie działa. Coś się nie zgadza? Skontaktuj się z nami.',
        contact: 'Skontaktuj się z nami',
        details: 'Przejdź do swoich danych',
        myAccount: 'Moje konto',
        newPassword: 'Poproś o nowe hasło',
        other: 'Ten link jest nieprawidłowy lub został już użyty. Poproś o nowy.',
        signInExpired: 'Ten link do logowania wygasł. Poproś o nowy.',
        signInUnknown:
            'Ten link do logowania jest nieprawidłowy lub został już użyty. Poproś o nowy.',
        signInUsed: 'Ten link do logowania został już użyty. Poproś o nowy.',
        title: 'Ten link nie działa',
    },
    done: {
        addressChanged: 'Twój adres e-mail został zmieniony.',
        byHand: 'Wylogowaliśmy wszystkie urządzenia, ale nie udało się przywrócić starego adresu e-mail. Skontaktuj się z nami.',
        copy: 'Prośba potwierdzona. Napiszemy, gdy kopia będzie gotowa.',
        erase: 'Prośba potwierdzona. Usuniemy Twoje konto i damy znać mailem.',
        eraseLater:
            'Prośba potwierdzona. Masz jeszcze zamówienie w toku. Usuniemy konto, gdy tylko się zakończy.',
    },
    kinds: {
        addressChange: {
            button: 'Potwierdź',
            text: 'To będzie nowy adres e-mail Twojego konta:',
            title: 'Potwierdź adres e-mail',
        },
        addressUndo: {
            button: 'To nie ja',
            text: 'Przywrócimy stary adres e-mail i wylogujemy wszystkie urządzenia. Potem wybierzesz nowe hasło.',
            title: 'To nie Ty?',
        },
        claim: {
            button: 'Potwierdź',
            text: 'Dodamy wcześniejsze zamówienia do Twojego konta, gdy potwierdzisz ten adres:',
            title: 'Potwierdź adres e-mail',
        },
        copy: {
            button: 'Poproś o kopię',
            text: 'Prosisz o kopię danych ze swojego konta.',
            title: 'Kopia Twoich danych',
        },
        erase: {
            button: 'Usuń konto',
            text: 'Usuniemy Twoje konto. Tego nie można cofnąć. Kwoty i dania z zamówień przechowujemy przez 7 lat do celów podatkowych, bez imienia, nazwiska i danych kontaktowych.',
            title: 'Usuń konto',
        },
        newAccount: {
            button: 'Załóż konto',
            text: 'Zakładasz konto dla adresu',
            title: 'Załóż konto',
        },
        signIn: {
            button: 'Zaloguj się',
            text: 'Logujesz się jako',
            title: 'Zaloguj się',
        },
    },
    privacy:
        'W naszej <link>polityce prywatności</link> przeczytasz, co robimy z Twoimi danymi.',
    signInFirst: {
        text: 'Nowy adres e-mail możesz potwierdzić tylko po zalogowaniu się na konto, którego dotyczy zmiana. Otwórz ten link na urządzeniu, na którym Twoje konto jest już zalogowane. Możesz też zalogować się tutaj za pomocą dotychczasowego adresu e-mail, a potem jeszcze raz kliknąć link w e-mailu. To nie Ty prosisz o zmianę? Nie musisz nic robić. Nic się nie zmieni.',
        title: 'Najpierw się zaloguj',
    },
    signingIn: 'Trwa logowanie',
    signingInAs: 'Trwa logowanie jako <strong>{email}</strong>',
    toAccount: 'Przejdź do konta',
};
