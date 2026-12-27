import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled: 'سفارش {number} در {shop} لغو شد. سؤال؟ {phone}',
    confirmed: 'سفارش {number} در {shop} ثبت شد. تحویل: {moment}. {link}',
    delayed:
        'سفارش {number} در {shop} کمی دیرتر آماده می‌شود. زمان جدید: {time}. ببخشید!',
    greeting: 'سلام {name}!',
    greetingWithoutName: 'سلام!',
    late: 'پرداخت سفارش {number} رسید، ولی زمان تحویل گذشته بود. تماس: {phone}',
    moment: '{day} {time}',
    noMoment: 'هنوز مشخص نشده',
    note: '{shop} درباره سفارش {number}:',
    noteRest: '... برای ادامه تماس بگیرید: {phone}',
    ready: 'سفارش {number} در {shop} آماده تحویل است.',
    unpaid: 'سفارش {number} لغو شد چون پرداخت انجام نشد. پولی کم نشده است.',
};
