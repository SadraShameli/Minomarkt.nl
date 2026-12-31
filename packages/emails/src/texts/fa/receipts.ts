import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'تاریخ صدور',
    difference: {
        subject:
            'رسید بازپرداخت مابه‌التفاوت سفارش شماره {number} شما در {shop}',
        text: 'سفارش شما در {shop} تغییر کرد. این رسید مابه‌التفاوتی است که به شما برمی‌گردد.',
    },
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
    refundedTotal: 'مبلغ برگشتی با مالیات بر ارزش افزوده',
    total: 'جمع کل با مالیات بر ارزش افزوده',
    vat: 'مالیات بر ارزش افزوده ⁦{rate}⁩',
    vatNumber: 'شماره مالیات بر ارزش افزوده (BTW)',
    vatOnDeposit: 'مالیات بر ارزش افزوده ⁦{rate}⁩ روی ودیعه ظرف',
};
