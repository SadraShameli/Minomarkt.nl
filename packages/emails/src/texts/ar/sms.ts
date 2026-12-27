import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled: 'أُلغي طلبك {number} لدى {shop}. أسئلة؟ اتصل على ⁦{phone}⁩.',
    confirmed:
        'وصل طلبك {number} إلى {shop}. الاستلام: {moment}. عرض الطلب: ⁦{link}⁩',
    delayed:
        'سيتأخر تجهيز طلبك {number} لدى {shop} قليلًا. موعد الاستلام الجديد: {time}. نعتذر عن الانتظار!',
    greeting: 'مرحبًا {name}!',
    greetingWithoutName: 'مرحبًا!',
    late: 'وصلت دفعة الطلب {number} بعد فوات موعد الاستلام. اتصل بنا: ⁦{phone}⁩',
    moment: '{day} {time}',
    noMoment: 'لم يُحدد بعد',
    note: 'من {shop} عن الطلب {number}:',
    noteRest: '… لمعرفة بقية التفاصيل اتصل بنا على ⁦{phone}⁩.',
    ready: 'الطلب {number} من {shop} جاهز للاستلام.',
    unpaid: 'أُلغي الطلب {number} لعدم اكتمال الدفع. لم يُخصم منك شيء.',
};
