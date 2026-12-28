import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled:
        'Zamówienie {number} w {shop} zostało anulowane. Pytania? Zadzwoń: {phone}.',
    confirmed:
        'Zamówienie {number} w {shop} przyjęte. Odbiór: {moment}. Twoje zamówienie: {link}',
    delayed:
        'Zamówienie {number} w {shop} będzie gotowe trochę później. Nowa godzina odbioru: {time}. Przepraszamy, że musisz poczekać!',
    greeting: 'Cześć, {name}!',
    greetingWithoutName: 'Cześć!',
    late: 'Płatność za zamówienie {number} dotarła, ale termin odbioru już minął. Zadzwoń do nas: {phone}.',
    moment: '{day}, {time}',
    noMoment: 'jeszcze nieustalony',
    note: 'Wiadomość od {shop} o zamówieniu {number}:',
    noteRest: '... Więcej informacji pod numerem {phone}',
    ready: 'Zamówienie {number} w {shop} jest gotowe do odbioru.',
    unpaid: 'Zamówienie {number} anulowane, bo płatność się nie powiodła. Nic nie zostało pobrane.',
};
