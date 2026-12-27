import type { payments as source } from '@minomarkt/emails/texts/nl/payments';
import type { Translated } from '@minomarkt/shared/translated';

export const payments: Translated<typeof source> = {
    amount: 'المبلغ',
    difference: {
        amount: 'الفرق الذي سنعيده إليك',
        subject: 'تغيّر طلبك {number} من {shop}: سنعيد إليك ⁦{amount}⁩',
        text: 'تغيّر طلبك. سنعيد إليك الفرق وقدره ⁦{amount}⁩.',
        title: 'سنعيد إليك الفرق: الطلب {number}',
    },
    failed: {
        subject: 'لم تكتمل عملية الدفع لطلبك من {shop}',
        text: 'للأسف لم تكتمل عملية الدفع لطلبك. حاول مرة أخرى بالضغط على الزر أدناه.',
        title: 'عذرًا، لم تكتمل عملية الدفع',
    },
    link: {
        changed: 'تغيّر طلبك. ادفع الفرق عبر الرابط أدناه أو عند الاستلام:',
        changedSubject:
            'تغيّر طلبك {number} من {shop}: بقي عليك دفع ⁦{amount}⁩',
        changedTitle: 'المبلغ المتبقي عليك دفعه: الطلب {number}',
        text: 'أنشأنا طلبًا لك. ادفع عبر الرابط أدناه عندما تكون مستعدًا:',
    },
    onHold: 'وصلنا طلبك، وسنبدأ في تحضيره فور تأكيد الدفع.',
    partRefunded: {
        subject: 'أُعيد جزء من مبلغ طلبك {number} من {shop}',
        text: 'أُعيد إليك جزء من مبلغ طلبك. تجد التفاصيل أدناه.',
        title: 'إعادة جزء من المبلغ: الطلب {number}',
    },
    pay: 'ادفع الآن',
    refunded: {
        subject: 'أُعيد مبلغ طلبك {number} من {shop}',
        text: 'أُعيد إليك مبلغ طلبك. تجد التفاصيل أدناه.',
        title: 'أُعيد مبلغ الطلب {number}',
    },
    returned: {
        subject: 'سنعيد إليك ⁦{amount}⁩',
        text: 'وصلتنا منك دفعة زائدة. سنعيد ⁦{amount}⁩ إلى حسابك.',
        title: 'سنعيد إليك مالك',
    },
    unpaid: {
        stillFree:
            'هل ما زال موعد الاستلام متاحًا؟ <link>ادفع هذا الطلب الآن</link>',
        subject: 'لم يكتمل الدفع، أُلغي الطلب {number}',
        text: 'لم تكتمل عملية الدفع، لذلك ألغينا الطلب {number}. لم يُخصم أي مبلغ منك.',
        title: 'لم تكتمل عملية الدفع',
    },
};
