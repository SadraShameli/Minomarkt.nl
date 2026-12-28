import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Ten adres e-mail należy już do innego konta. Twój adres e-mail nie został zmieniony.',
        addressInUseGoogle:
            'Istnieje już konto z tym adresem e-mail. Zaloguj się linkiem z e-maila, a potem połącz konto Google w sekcji „Moje dane”.',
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
            'Dziś możemy wysłać już tylko kilka e-maili dotyczących kont. Jeśli wiadomość nie dotrze, spróbuj jutro.',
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
    shop: {
        allergens: '{item} zawiera alergeny, których unikasz: {names}.',
        alreadyOrdered: 'To zamówienie jest już złożone.',
        busy: 'Mamy teraz duży ruch. Spróbuj ponownie za kilka sekund.',
        cartEmpty: 'Twój koszyk jest pusty',
        checkDetails: 'Sprawdź swoje dane i spróbuj ponownie.',
        choiceOff:
            'Tego, co wybrano w „{group}”, już nie ma. Wybierz coś innego.',
        choiceRequired: 'Wybierz jeszcze coś w „{group}”.',
        choiceTooFew:
            'Wybierz co najmniej {minimum, plural, one {{minimum} opcję} few {{minimum} opcje} many {{minimum} opcji} other {{minimum} opcji}} w „{group}”.',
        choiceTooMany:
            'W „{group}” możesz wybrać najwyżej {maximum, plural, one {{maximum} opcję} few {{maximum} opcje} many {{maximum} opcji} other {{maximum} opcji}}.',
        confirmPickup:
            'Zanim przejdziesz dalej, potwierdź, że to zamówienie z odbiorem własnym.',
        coupon: {
            alreadyAdded: 'Kod rabatowy „{code}” jest już zastosowany.',
            email: 'Aby użyć kodu rabatowego „{code}”, podaj przy kasie poprawny adres e-mail.',
            expired: 'Kod rabatowy „{code}” stracił ważność.',
            maximum: 'Kod rabatowy „{code}” działa do kwoty {amount} włącznie.',
            minimum: 'Kod rabatowy „{code}” działa od kwoty {amount}.',
            notForAll:
                'Kod rabatowy „{code}” nie obejmuje wszystkich produktów w koszyku.',
            notForThese:
                'Kod rabatowy „{code}” nie obejmuje produktów w Twoim koszyku.',
            notOnOffer:
                'Kod rabatowy „{code}” nie obejmuje produktów w promocji.',
            notYet: 'Kod rabatowy „{code}” jest nieważny.',
            standsAlone:
                'Kod rabatowy „{code}” jest już zastosowany i nie łączy się z innym kodem.',
            unknown: 'Kod rabatowy „{code}” nie istnieje.',
            used: 'Kod rabatowy „{code}” został już wykorzystany maksymalną liczbę razy.',
        },
        couponGone: {
            gone: 'Kod rabatowy „{code}” został usunięty z koszyka.',
            minimum:
                'Kod rabatowy „{code}” działa od kwoty {amount}, więc został usunięty z zamówienia.',
            otherCode:
                'Kod rabatowy „{code}” został usunięty z koszyka: kod „{other}” nie łączy się z innym kodem.',
            points: 'Rabat za punkty Mino został usunięty: kod „{code}” nie łączy się z punktami Mino.',
            reason: 'Kod rabatowy „{code}” został usunięty z koszyka: {reason}',
            sameCode:
                'Kod rabatowy „{code}” został usunięty z koszyka: ten kod nie łączy się z innym.',
        },
        dishMaximum: 'Najwyżej {maximum}× {name} w jednym zamówieniu.',
        gone: '{name}: już niedostępne.',
        itemsMaximum:
            'Limit w jednym zamówieniu: {maximum, plural, one {{maximum} produkt} few {{maximum} produkty} many {{maximum} produktów} other {{maximum} produktu}}. Każde danie w zestawie też się liczy.',
        lineGone: 'Tego dania nie ma już w Twoim koszyku.',
        noTimes: 'Nie ma teraz wolnych godzin odbioru. Skontaktuj się z nami.',
        off: '{name}: teraz niedostępne.',
        orderingOff: 'Zamówienia online są teraz wyłączone.',
        orderingOffUntil:
            'Zamówienia online są teraz wyłączone. Znów zamówisz od: {moment}.',
        packageGone: 'Tego zestawu już nie ma.',
        paymentFailed:
            'Nie udało się rozpocząć płatności. Spróbuj ponownie lub wybierz inną metodę. Jeśli to nie pomoże, skontaktuj się z nami.',
        paymentWaits: 'Przygotowujemy Twoją płatność. To potrwa kilka sekund.',
        points: 'Punktów Mino nie można teraz wymienić.',
        pointsGone:
            'Liczba Twoich punktów Mino właśnie się zmieniła i nie wystarcza na ten rabat. Usunęliśmy rabat: sprawdź łączną kwotę i ponownie spróbuj dokończyć zamówienie.',
        preorderClosed: '{name}: przedsprzedaż jest już zamknięta.',
        preorderDays:
            'W koszyku masz dania na różne dni odbioru. Złóż osobne zamówienie na każdy dzień.',
        required: {
            email: 'Podaj swój adres e-mail.',
            firstName: 'Podaj swoje imię.',
            lastName: 'Podaj swoje nazwisko.',
            note: 'Wpisz uwagi.',
            phone: 'Podaj swój numer telefonu.',
        },
        stockGone: '{name}: chwilowo brak.',
        stockLow: 'Zostało tylko {left}× {name}.',
        timeFull:
            'Niestety na tę godzinę nie ma już wolnych miejsc. Wybierz inną.',
        timeMissing: 'Wybierz godzinę odbioru, aby dokończyć zamówienie.',
        timeOff: 'Ta godzina odbioru jest niedostępna. Wybierz inną.',
        tooLong:
            'Użyj nie więcej niż {maximum, plural, one {{maximum} znaku} few {{maximum} znaków} many {{maximum} znaków} other {{maximum} znaku}}.',
        tooMany: 'Za dużo prób. Spróbuj ponownie później.',
        totalChanged: 'Twoje zamówienie się zmieniło',
        validPhone: 'Podaj poprawny numer telefonu.',
        weightMaximum: 'Najwyżej {maximum} kg w jednym zamówieniu.',
        welcome: {
            firstOrder:
                'Rabat powitalny jest tylko na pierwsze zamówienie online. Usunęliśmy kod: sprawdź nową sumę i zamów ponownie.',
            minimum:
                'Twój rabat powitalny działa od kwoty {amount}. Gdy znów ją przekroczysz, rabat sam wróci.',
            removed: 'Rabat powitalny został usunięty.',
            standsAlone:
                'Rabat powitalny został usunięty: kod „{code}” nie łączy się z innym kodem.',
        },
    },
};
