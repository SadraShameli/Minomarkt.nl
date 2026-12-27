import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'Zamówienie {number} anulowane',
        text: 'Twoje zamówienie {number} zostało anulowane. Masz pytania? Odezwij się do nas, chętnie pomożemy.',
        title: 'Zamówienie anulowane',
    },
    cancelledShort: {
        subject: 'Twoje zamówienie nr {number} zostało anulowane',
        text: 'Dajemy znać, że Twoje zamówienie {number} zostało anulowane.',
        title: 'Zamówienie anulowane: nr {number}',
    },
    confirmed: {
        late: 'Zamówienie {number} opłacone, zadzwoń po nowy termin odbioru',
        lateText:
            'Twoja płatność dotarła, ale termin odbioru już minął. Zadzwoń do nas: {phone}, a ustalimy nowy.',
        noMoment: 'jeszcze nieustalony',
        subject: 'Zamówienie {number} przyjęte, odbiór: {moment}',
        text: 'Dziękujemy za zamówienie w {shop}. Mamy je i bierzemy się do pracy.',
    },
    details: {
        subject: 'Szczegóły zamówienia {number} w {shop}',
        text: 'Oto szczegóły Twojego zamówienia, data: {date}.',
        title: 'Szczegóły zamówienia {number}',
    },
    finished: {
        subject: 'Twoje zamówienie {number} jest zakończone',
        text: 'Z Twoim zamówieniem wszystko już załatwione.',
        title: 'Zamówienie zakończone',
    },
    note: {
        subject: 'Wiadomość o Twoim zamówieniu w {shop}',
        text: 'Mamy wiadomość do Twojego zamówienia:',
        title: 'Wiadomość o Twoim zamówieniu',
    },
    ready: {
        subject: 'Zamówienie {number} gotowe do odbioru',
        text: 'Dobra wiadomość: Twoje zamówienie jest gotowe i czeka na Ciebie.',
        title: 'Zamówienie jest gotowe',
    },
    received: {
        subject: 'Mamy Twoje zamówienie w {shop}!',
        text: 'Twoje zamówienie {number} dotarło i już się nim zajmujemy.',
    },
    reminder: {
        subject: 'Dzisiaj {time} → odbiór zamówienia {number}',
        subjectWithoutTime: 'Dzisiaj → odbiór zamówienia {number}',
        text: 'Krótkie przypomnienie: dzisiaj odbierasz zamówienie. Damy Ci znać, gdy tylko będzie gotowe.',
        title: 'Przypomnienie: odbiór dzisiaj',
    },
    thanks: 'Dziękujemy za zamówienie',
    withdrawal: {
        askedOn: 'Data prośby',
        next: 'Sprawdzimy Twoją prośbę i odezwiemy się w sprawie dalszych kroków, także zwrotu pieniędzy.',
        subject: 'Mamy Twoją prośbę dotyczącą zamówienia {number}',
        text: 'Dotarła do nas Twoja prośba o odstąpienie od tego zamówienia.',
        title: 'Mamy Twoją prośbę',
    },
};
