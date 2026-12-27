import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'التاريخ',
    number: 'رقم الإيصال',
    open: 'عرض الإيصال',
    partRefunded: {
        subject: 'أُعيد جزء من مبلغ طلبك من {shop}، رقم {number}',
        text: 'أُعيد إليك جزء من مبلغ طلبك من {shop}.',
    },
    receipt: {
        subject: 'إيصال الطلب {number}',
        text: 'هذا ما اشتريته من عندنا:',
        title: 'إيصالك',
    },
    refunded: {
        subject: 'أُعيد مبلغ طلبك من {shop}، رقم {number}',
        text: 'أُعيد إليك مبلغ طلبك من {shop}.',
    },
    refundedTotal: 'المبلغ المُعاد شامل الضريبة',
    total: 'المجموع شامل الضريبة',
    vat: 'ضريبة القيمة المضافة {rate}',
    vatNumber: 'الرقم الضريبي {number}',
    vatOnDeposit: 'ضريبة {rate} على تأمين العبوات',
};
