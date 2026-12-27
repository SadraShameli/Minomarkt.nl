import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled: 'سفارش {number} در {shop} لغو شد. سؤالی دارید؟ تماس: ⁦{phone}⁩',
    confirmed:
        'سفارش {number} در {shop} دریافت شد. تحویل: {moment}. مشاهده سفارش: {link}',
    delayed:
        'سفارش {number} در {shop} کمی دیرتر آماده می‌شود. زمان جدید تحویل: {time}. بابت معطلی عذر می‌خواهیم!',
    greeting: 'سلام {name}!',
    greetingWithoutName: 'سلام!',
    late: 'پرداخت سفارش {number} رسید، ولی زمان تحویل گذشته بود. تماس: ⁦{phone}⁩',
    moment: '{day} ساعت {time}',
    noMoment: 'هنوز مشخص نشده',
    note: 'پیام {shop} درباره سفارش {number}:',
    noteRest: '... برای شنیدن بقیهٔ پیام با ما تماس بگیرید: ⁦{phone}⁩',
    ready: 'سفارش {number} در {shop} آماده تحویل است.',
    unpaid: 'سفارش {number} لغو شد چون پرداخت انجام نشد. پولی کم نشده است.',
};
