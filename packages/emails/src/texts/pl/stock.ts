import type { stock as source } from '@minomarkt/emails/texts/nl/stock';
import type { Translated } from '@minomarkt/shared/translated';

export const stock: Translated<typeof source> = {
    back: {
        button: 'Zobacz danie',
        subject: 'Znów w sprzedaży: {dish}',
        text: 'Dobra wiadomość: to danie znów można zamówić.',
        title: 'Znów w sprzedaży',
    },
    confirm: {
        button: 'Potwierdź',
        expiry: 'Ten link jest ważny jeszcze {period}.',
        subject: 'Potwierdź powiadomienie: {dish}',
        text: 'Chcesz wiadomość, gdy to danie wróci? Potwierdź swój adres e-mail.',
        title: 'Potwierdź powiadomienie',
        why: 'Dostajesz tego e-maila, bo ktoś poprosił o powiadomienie na ten adres. To nie Ty? Skontaktuj się z nami, jeśli takie wiadomości będą się powtarzać.',
    },
    confirmed: {
        subject: 'Powiadomienie włączone: {dish}',
        text: 'Napiszemy, gdy tylko to danie znów będzie można zamówić.',
        title: 'Powiadomienie włączone',
    },
    stop: 'Dostajesz tego e-maila, bo zamówiono powiadomienie na ten adres. Nie chcesz go? <link>Wyłącz powiadomienie</link>',
};
