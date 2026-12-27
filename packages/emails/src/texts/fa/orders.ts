import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'سفارش {number} لغو شد',
        text: 'سفارش {number} شما لغو شد. سؤالی دارید؟ با ما تماس بگیرید، با کمال میل کمکتان می‌کنیم.',
        title: 'سفارش شما لغو شد',
    },
    cancelledShort: {
        subject: 'سفارش شماره {number} شما لغو شد',
        text: 'خواستیم خبر بدهیم که سفارش {number} شما لغو شد.',
        title: 'سفارش لغو شد: شماره {number}',
    },
    confirmed: {
        late: 'سفارش {number} پرداخت شد، برای زمان تحویل جدید با ما تماس بگیرید',
        lateText:
            'پرداخت شما رسید، اما زمان تحویلتان گذشته بود. با شماره ⁦{phone}⁩ تماس بگیرید تا زمان جدیدی هماهنگ کنیم.',
        noMoment: 'هنوز مشخص نشده',
        subject: 'سفارش {number} دریافت شد، تحویل: {moment}',
        text: 'از سفارشتان در {shop} ممنونیم. سفارش به دستمان رسید و دست به کار می‌شویم.',
    },
    details: {
        subject: 'جزئیات سفارش {number} در {shop}',
        text: 'این هم جزئیات سفارش شما در تاریخ {date}:',
        title: 'جزئیات سفارش {number}',
    },
    finished: {
        subject: 'سفارش {number} شما تکمیل شد',
        text: 'سفارشتان را پردازش کردیم.',
        title: 'سفارش شما تکمیل شد',
    },
    note: {
        subject: 'یک یادداشت برای سفارش شما در {shop}',
        text: 'برای سفارشتان یک یادداشت گذاشتیم:',
        title: 'یک یادداشت برای سفارش شما',
    },
    ready: {
        subject: 'سفارش {number} آماده تحویل است',
        text: 'خبر خوش: سفارشتان آماده است و منتظر شماست.',
        title: 'سفارش شما آماده است',
    },
    received: {
        subject: 'سفارش شما در {shop} به دستمان رسید!',
        text: 'سفارش {number} شما به دستمان رسید و داریم روی آن کار می‌کنیم.',
    },
    reminder: {
        subject: 'امروز {time} ← تحویل سفارش {number}',
        subjectWithoutTime: 'امروز ← تحویل سفارش {number}',
        text: 'یک یادآوری کوتاه: امروز سفارشتان را تحویل می‌گیرید. همین که آماده شد خبرتان می‌کنیم.',
        title: 'یادآوری: تحویل امروز',
    },
    thanks: 'از سفارش شما ممنونیم',
    withdrawal: {
        askedOn: 'تاریخ درخواست',
        next: 'درخواستتان را بررسی می‌کنیم و درباره مراحل بعدی و پولی که پس می‌گیرید با شما تماس می‌گیریم.',
        subject: 'درخواست شما برای سفارش {number} رسید',
        text: 'درخواست شما برای انصراف از این سفارش به دستمان رسید.',
        title: 'درخواست شما رسید',
    },
};
