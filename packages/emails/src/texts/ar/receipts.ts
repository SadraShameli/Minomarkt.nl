import type { receipts as source } from '@minomarkt/emails/texts/nl/receipts';
import type { Translated } from '@minomarkt/shared/translated';

export const receipts: Translated<typeof source> = {
    date: 'تاريخ الإصدار',
    difference: {
        subject:
            'إيصال فرق المبلغ الذي سنعيده إليك عن طلبك رقم {number} من {shop}',
        text: 'تغيّر طلبك من {shop}. هذا إيصال الفرق الذي سنعيده إليك.',
    },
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
    refundedTotal: 'المبلغ المُعاد شامل ضريبة القيمة المضافة',
    total: 'المجموع شامل ضريبة القيمة المضافة',
    vat: 'ضريبة القيمة المضافة ⁦{rate}⁩',
    vatNumber: 'الرقم الضريبي',
    vatOnDeposit: 'ضريبة القيمة المضافة ⁦{rate}⁩ على تأمين العبوات',
};
