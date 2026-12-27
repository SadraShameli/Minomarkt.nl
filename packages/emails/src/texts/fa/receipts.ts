import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'تاریخ',
    number: 'شماره رسید',
    open: 'دیدن رسید',
    partRefunded: {
        subject:
            'بخشی از پول سفارش شما در {shop} برگشت داده شد، شماره {number}',
        text: 'بخشی از پول سفارشتان در {shop} را برگرداندیم.',
    },
    receipt: {
        subject: 'رسید سفارش {number}',
        text: 'خرید شما از ما:',
        title: 'رسید شما',
    },
    refunded: {
        subject: 'پول سفارش شما در {shop} برگشت داده شد، شماره {number}',
        text: 'پول سفارشتان در {shop} را برگرداندیم.',
    },
    refundedTotal: 'مبلغ برگشتی با مالیات',
    total: 'جمع کل با مالیات',
    vat: 'مالیات {rate}',
    vatNumber: 'شماره مالیاتی {number}',
    vatOnDeposit: 'مالیات {rate} روی گرویی بطری',
};
