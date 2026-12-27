import type { orders as source } from '@minomarkt/emails/texts/nl/orders';
import type { Translated } from '@minomarkt/shared/translated';

export const orders: Translated<typeof source> = {
    cancelled: {
        subject: 'أُلغي الطلب {number}',
        text: 'أُلغي طلبك {number}. هل لديك أسئلة؟ تواصل معنا، يسعدنا أن نساعدك.',
        title: 'أُلغي طلبك',
    },
    cancelledShort: {
        subject: 'أُلغي طلبك رقم {number}',
        text: 'نود إعلامك بأن طلبك {number} قد أُلغي.',
        title: 'أُلغي الطلب رقم {number}',
    },
    confirmed: {
        late: 'دُفع الطلب {number}، اتصل بنا لتحديد موعد استلام جديد',
        lateText:
            'وصلتنا دفعتك، لكن موعد الاستلام كان قد فات. اتصل بنا على {phone} لنتفق على موعد جديد.',
        noMoment: 'لم يُحدد بعد',
        subject: 'وصلنا الطلب {number}، الاستلام: {moment}',
        text: 'شكرًا لطلبك من {shop}. وصلنا طلبك وسنبدأ في تحضيره.',
    },
    details: {
        subject: 'تفاصيل الطلب {number} من {shop}',
        text: 'إليك تفاصيل طلبك بتاريخ {date}:',
        title: 'تفاصيل الطلب {number}',
    },
    finished: {
        subject: 'اكتمل طلبك {number}',
        text: 'انتهينا من طلبك.',
        title: 'اكتمل طلبك',
    },
    note: {
        subject: 'ملاحظة بخصوص طلبك من {shop}',
        text: 'أضفنا ملاحظة إلى طلبك:',
        title: 'ملاحظة بخصوص طلبك',
    },
    ready: {
        subject: 'الطلب {number} جاهز للاستلام',
        text: 'خبر سار: طلبك جاهز وبانتظارك.',
        title: 'طلبك جاهز',
    },
    received: {
        subject: 'وصلنا طلبك من {shop}!',
        text: 'وصلنا طلبك {number} ونعمل عليه الآن.',
    },
    reminder: {
        subject: 'اليوم {time} ← استلام الطلب {number}',
        subjectWithoutTime: 'اليوم ← استلام الطلب {number}',
        text: 'تذكير سريع: موعد استلام طلبك اليوم. سنخبرك فور أن يصبح جاهزًا.',
        title: 'تذكير: الاستلام اليوم',
    },
    thanks: 'شكرًا لطلبك',
    withdrawal: {
        askedOn: 'تاريخ الإرسال',
        next: 'سنراجع رسالتك ونتواصل معك بشأن الخطوات التالية، وكذلك بشأن المبلغ الذي ستسترده.',
        subject: 'وصلتنا رسالتك بشأن الطلب {number}',
        text: 'وصلتنا رسالتك التي ترغب فيها بالعدول عن هذا الطلب.',
        title: 'وصلتنا رسالتك',
    },
};
