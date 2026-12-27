import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Zapisz kilka adresów, aby szybciej zamawiać.',
            title: 'Adresy',
        },
        points: {
            text: 'Zbieraj punkty Mino przy każdym zamówieniu i wymieniaj je na rabat.',
            title: 'Punkty Mino',
        },
        saved: {
            text: 'Zapisz ulubione dania, aby później szybko je znaleźć i zamówić.',
            title: 'Ulubione',
        },
        title: 'Z kontem',
    },
    card: {
        forgotten: 'Nie pamiętasz hasła?',
        google: 'Kontynuuj z Google',
        next: 'Dalej',
        nextText:
            'Za pomocą linku z e-maila możesz się zalogować lub założyć konto.',
        orByEmail: 'lub podaj adres e-mail',
        password: 'Hasło',
        signIn: 'Zaloguj się',
        stay: 'Nie wylogowuj mnie',
        title: 'Zaloguj się lub załóż konto',
        withLink: 'Wolisz link w e-mailu?',
        withPassword: 'Wolisz zalogować się hasłem?',
    },
    errors: {
        currentPassword: 'Podaj obecne hasło.',
        emailTooLong:
            'Ten adres e-mail jest za długi. Maksymalna liczba znaków: {maximum}.',
        passwordsDiffer: 'Hasła nie są takie same.',
        required: 'Pole „{field}” jest wymagane.',
        tooLong: 'Maksymalna liczba znaków: {maximum}.',
        tooShort: 'Minimalna liczba znaków: {minimum}.',
    },
    needsScripts:
        'Do obsługi konta ta strona potrzebuje JavaScriptu. Włącz go i spróbuj ponownie.',
    newPassword: {
        ask: {
            button: 'Wyślij link',
            text: 'Podaj swój adres e-mail i poproś o link do ustawienia nowego hasła.',
            title: 'Nie pamiętasz hasła',
        },
        changed: 'Twoje hasło zostało zmienione.',
        choose: {
            button: 'Zapisz hasło',
            password: 'Nowe hasło',
            repeated: 'Powtórz nowe hasło',
            text: 'Wybierz nowe hasło do swojego konta.',
            title: 'Ustaw nowe hasło',
        },
        saved: {
            title: 'Hasło zapisane',
            toAccount: 'Przejdź do konta',
        },
        sent: 'Kliknij link w e-mailu, aby ustawić nowe hasło. E-mail nie dotarł? Sprawdź folder ze spamem. Możliwe, że nie ma konta z tym adresem e-mail. Jeśli nadal się nie udaje, skontaktuj się z nami.',
        undone: {
            cancelled:
                'Zmiana została anulowana, a wszystkie urządzenia wylogowane. Wybierz teraz nowe hasło.',
            confirmed:
                'Twój adres e-mail jest potwierdzony. Stare hasło już nie działa. Wybierz nowe hasło.',
            putBack:
                'Stary adres e-mail wrócił na Twoje konto, a wszystkie urządzenia są wylogowane. Wybierz teraz nowe hasło.',
        },
    },
    sent: {
        back: 'Wróć do logowania',
        text: 'Kliknij link w e-mailu, aby przejść dalej. E-mail nie dotarł? Sprawdź folder ze spamem albo skontaktuj się z nami.',
        title: 'Sprawdź pocztę',
    },
    sessionEnded:
        'Sesja w międzyczasie wygasła. Zaloguj się, aby wrócić do poprzedniego miejsca.',
    title: 'Moje konto',
};
