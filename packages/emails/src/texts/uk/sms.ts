import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled: 'Замовлення {number} у {shop} скасовано. Питання? {phone}',
    confirmed:
        'Замовлення {number} у {shop} прийнято. Забрати: {moment}. {link}',
    delayed:
        'Замовлення {number} у {shop} буде трохи пізніше. Новий час: {time}. Вибачте!',
    greeting: 'Вітаємо, {name}!',
    greetingWithoutName: 'Вітаємо!',
    late: 'Оплата замовлення {number} надійшла, але час минув. Телефонуйте: {phone}',
    moment: '{day}, {time}',
    noMoment: 'ще не визначено',
    note: '{shop}, замовлення {number}:',
    noteRest: '... Решта за телефоном: {phone}',
    ready: 'Замовлення {number} у {shop} готове, забирайте.',
    unpaid: 'Замовлення {number} скасовано: оплата не пройшла. Кошти не списано.',
};
