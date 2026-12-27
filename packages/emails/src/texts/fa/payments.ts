import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'مبلغ',
    difference: {
        amount: 'مابه‌التفاوتی که به شما برمی‌گردد',
        subject:
            'سفارش {number} شما در {shop} تغییر کرد: ⁦{amount}⁩ به شما برمی‌گردد',
        text: 'سفارش شما تغییر کرد. مابه‌التفاوت ⁦{amount}⁩ به شما برمی‌گردد.',
        title: 'مابه‌التفاوت به شما برمی‌گردد: سفارش {number}',
    },
    failed: {
        subject: 'ثبت سفارش شما در {shop} ناموفق بود',
        text: 'متأسفانه پرداخت سفارشتان انجام نشد. با دکمه زیر دوباره امتحان کنید.',
        title: 'متأسفیم، ثبت سفارشتان ناموفق بود',
    },
    link: {
        changed:
            'سفارش شما تغییر کرد. مابه‌التفاوت را با لینک زیر یا هنگام تحویل بپردازید:',
        changedSubject:
            'سفارش {number} شما در {shop} تغییر کرد: ⁦{amount}⁩ دیگر باید بپردازید',
        changedTitle: 'مبلغ باقی‌مانده برای پرداخت: سفارش {number}',
        text: 'یک سفارش برایتان ثبت کردیم. هر وقت آماده بودید با لینک زیر پرداخت کنید:',
    },
    onHold: 'سفارشتان به دستمان رسید. همین که پرداخت تأیید شود، شروع می‌کنیم.',
    partRefunded: {
        subject: 'بخشی از پول سفارش {number} شما در {shop} برگشت داده شد',
        text: 'بخشی از پول سفارشتان را برگرداندیم. جزئیات را پایین می‌بینید.',
        title: 'برگشت بخشی از پول: سفارش {number}',
    },
    pay: 'پرداخت سفارش',
    refunded: {
        subject: 'پول سفارش {number} شما در {shop} برگشت داده شد',
        text: 'پول سفارشتان را برگرداندیم. جزئیات را پایین می‌بینید.',
        title: 'پول سفارش {number} برگشت داده شد',
    },
    returned: {
        subject: '⁦{amount}⁩ به شما برمی‌گردد',
        text: 'یک پرداخت اضافه از شما دریافت کردیم. ⁦{amount}⁩ به حسابتان برمی‌گردد.',
        title: 'پولتان برمی‌گردد',
    },
    unpaid: {
        stillFree:
            'زمان تحویلتان هنوز خالی است؟ <link>همین حالا پرداخت کنید</link>',
        subject: 'پرداخت انجام نشد، سفارش {number} لغو شد',
        text: 'چون پرداخت انجام نشد، سفارش {number} را لغو کردیم. پولی از حسابتان کم نشده است.',
        title: 'پرداخت شما انجام نشد',
    },
};
