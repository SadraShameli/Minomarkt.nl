import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'Ten link jest ważny {period} i działa tylko raz.',
        text: 'Kliknij przycisk poniżej, aby używać tego adresu e-mail na swoim koncie w {shop}. Zrób to na urządzeniu, na którym Twoje konto jest zalogowane. Do tego czasu obowiązuje dotychczasowy adres.',
        title: 'Potwierdź nowy adres e-mail',
    },
    changed: {
        help: 'To nie Ty? Skontaktuj się z nami: <phone></phone> lub <email></email>.',
        text: 'Adres e-mail Twojego konta został zmieniony.',
        title: 'Twój adres e-mail został zmieniony',
    },
    changeNotice: {
        button: 'To nie ja',
        expiry: 'Ten przycisk przywraca stary adres e-mail, nawet jeśli został już zmieniony. Przycisk jest ważny {period} i działa tylko raz.',
        text: 'Otrzymaliśmy prośbę o zmianę adresu e-mail Twojego konta w {shop} na {email}. To Ty? Nie musisz nic robić.',
        title: 'Twój adres e-mail jest zmieniany',
    },
    confirm: {
        button: 'Potwierdź adres e-mail',
        ignore: 'Możesz zignorować tę wiadomość.',
        subject: 'Potwierdź swój adres e-mail w {shop}',
        text: 'Gdy potwierdzisz, że {email} to Twój adres e-mail, dodamy wcześniejsze zamówienia do Twojego konta.',
        title: 'Potwierdź swój adres e-mail',
    },
    created: {
        button: 'Ustaw hasło',
        link: 'Zobacz moje konto',
        subject: 'Twoje konto w {shop} jest gotowe!',
        text: 'Dziękujemy za założenie konta w {shop}.',
        title: 'Witamy w {shop}',
    },
    linkExpiry: 'Ten link jest ważny {period} i działa tylko raz.',
    passwordChanged: {
        help: 'To nie Ty? Skontaktuj się z nami od razu.',
        text: 'Hasło do Twojego konta w {shop} zostało zmienione.',
        title: 'Twoje hasło zostało zmienione',
    },
    passwordReset: {
        button: 'Ustaw nowe hasło',
        subject: 'Nowe hasło do {shop}',
        text: 'Otrzymaliśmy prośbę o nowe hasło do Twojego konta w {shop}.',
        title: 'Ustaw nowe hasło',
    },
};
