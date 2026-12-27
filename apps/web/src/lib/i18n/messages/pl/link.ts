import type { Translated } from '@minomarkt/shared/translated';

import type { link as source } from '~/lib/i18n/messages/nl/link';

export const link: Translated<typeof source> = {
    dead: {
        contact: 'Skontaktuj się z nami',
        details: 'Przejdź do swoich danych',
        myAccount: 'Moje konto',
        newPassword: 'Poproś o nowe hasło',
        title: 'Ten link nie działa',
    },
    done: {
        addressChanged: 'Twój adres e-mail został zmieniony.',
        byHand:
            'Wylogowaliśmy wszystkie urządzenia, ale nie udało się przywrócić starego adresu e-mail. Skontaktuj się z nami.',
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
            text:
                'Przywrócimy stary adres e-mail i wylogujemy wszystkie urządzenia. Potem wybierzesz nowe hasło.',
            title: 'To nie Ty?',
        },
        claim: {
            button: 'Potwierdź',
            text:
                'Dodamy wcześniejsze zamówienia do Twojego konta, gdy potwierdzisz ten adres:',
            title: 'Potwierdź adres e-mail',
        },
        copy: {
            button: 'Poproś o kopię',
            text: 'Prosisz o kopię danych ze swojego konta.',
            title: 'Kopia Twoich danych',
        },
        erase: {
            button: 'Usuń konto',
            text:
                'Usuniemy Twoje konto. Tego nie można cofnąć. Kwoty i dania z zamówień przechowujemy przez 7 lat do celów podatkowych, bez imienia, nazwiska i danych kontaktowych.',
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
    signingIn: 'Trwa logowanie',
    signingInAs: 'Trwa logowanie jako <strong>{email}</strong>',
    toAccount: 'Przejdź do konta',
};
