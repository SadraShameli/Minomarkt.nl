import type { stock as source } from '@minomarkt/emails/texts/nl/stock';
import type { Translated } from '@minomarkt/shared/translated';

export const stock: Translated<typeof source> = {
    back: {
        button: 'عرض الطبق',
        subject: 'يمكنك طلبه من جديد: {dish}',
        text: 'خبر سار: يمكنك طلب هذا الطبق من جديد.',
        title: 'متوفر من جديد',
    },
    confirm: {
        button: 'تأكيد',
        expiry: 'هذا الرابط صالح لمدة {period}.',
        subject: 'أكّد تنبيه التوفر: {dish}',
        text: 'هل تريد رسالة عندما يعود هذا الطبق؟ إذن أكّد بريدك الإلكتروني.',
        title: 'أكّد تنبيه التوفر',
        why: 'تصلك هذه الرسالة لأن شخصًا ما طلب تنبيهًا بهذا البريد. لم تكن أنت؟ تواصل معنا إذا استمرت هذه الرسائل.',
    },
    confirmed: {
        subject: 'تنبيه التوفر مفعّل: {dish}',
        text: 'سنرسل إليك رسالة فور إمكانية طلب هذا الطبق من جديد.',
        title: 'تنبيه التوفر مفعّل',
    },
    stop: 'تصلك هذه الرسالة لأنك طلبت تنبيهًا بهذا البريد. لا تريد ذلك؟ <link>ألغِ الاشتراك</link>',
};
