import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Ten adres e-mail należy już do innego konta. Twój adres e-mail nie został zmieniony.',
        addressInUseGoogle:
            'Istnieje już konto z tym adresem e-mail. Zaloguj się linkiem z e-maila, a potem połącz Google w swoich danych.',
        askLater: 'Za dużo prób. Spróbuj później.',
        deadLink:
            'Ten link jest nieprawidłowy lub został już użyty. Poproś o nowy.',
        googleInUse: 'To konto Google należy już do innego konta.',
        googleUnconfirmed:
            'Google nie przekazało potwierdzonego adresu e-mail.',
        messageOff:
            'Nie możemy teraz wysłać tego e-maila. Skontaktuj się z nami.',
        messageOffSignIn:
            'Nie możemy teraz wysłać linku do logowania. Zaloguj się hasłem lub przez Google.',
        noMailToday:
            'Dziś nie możemy już wysyłać e-maili dotyczących kont. Spróbuj jutro.',
        noMailTodayPassword:
            'Dziś prawie nie możemy wysyłać e-maili dotyczących kont. Jeśli e-mail nie dotrze, spróbuj jutro.',
        noMailTodaySignIn:
            'Dziś nie możemy wysłać Ci linku do logowania. Zaloguj się hasłem lub przez Google albo spróbuj jutro.',
        otherCustomer:
            'W międzyczasie zalogowano się na inne konto. Nic nie zostało zapisane.',
        passwordTooShort: 'Minimalna liczba znaków: {minimum}.',
        postcodeInvalid: 'Nieprawidłowy kod pocztowy.',
        postcodeUnavailable:
            'Wyszukiwanie adresów teraz nie działa. Wpisz ulicę i miejscowość samodzielnie.',
        postcodeUnknown: 'Nie znaleziono adresu.',
        signInFailed:
            'Ten adres e-mail lub hasło się nie zgadza. Możesz też zalogować się linkiem z e-maila lub przez Google.',
        signInFailedGoogle:
            'Logowanie przez Google się nie udało. Spróbuj ponownie lub wybierz inny sposób.',
        staffAddress: 'Zaloguj się na stronie dla pracowników.',
        tooManySignIns:
            'Za dużo prób logowania. Spróbuj ponownie za kilka minut.',
        wrongPassword: 'To hasło się nie zgadza. Spróbuj ponownie.',
    },
};
