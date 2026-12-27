import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled: 'ألغي الطلب {number} من {shop}. اتصل: {phone}',
    confirmed: 'وصلنا الطلب {number} من {shop}. الاستلام: {moment}. {link}',
    delayed:
        'سيتأخر الطلب {number} من {shop} قليلًا. الموعد الجديد: {time}. نعتذر!',
    greeting: 'مرحبًا {name}!',
    greetingWithoutName: 'مرحبًا!',
    late: 'وصلت دفعة الطلب {number} بعد فوات موعد الاستلام. اتصل بنا: {phone}',
    moment: '{day} {time}',
    noMoment: 'لم يُحدد بعد',
    note: 'من {shop} عن الطلب {number}:',
    noteRest: '... للبقية اتصل بنا: {phone}',
    ready: 'الطلب {number} من {shop} جاهز للاستلام.',
    unpaid: 'أُلغي الطلب {number} لعدم اكتمال الدفع. لم يُخصم منك شيء.',
};
