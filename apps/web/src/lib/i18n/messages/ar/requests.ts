import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'أدخل التاريخ بصيغة ⁦DD/MM/YYYY⁩.',
        dateTooEarly: 'اختر تاريخًا ابتداءً من الغد.',
        email: 'اكتب بريدًا إلكترونيًا صحيحًا.',
        emailTooLong:
            'هذا البريد الإلكتروني طويل جدًا. الحد الأقصى لعدد الأحرف: {maximum}.',
        number: 'اكتب رقمًا ابتداءً من 1.',
        phone: 'اكتب رقم هاتف صحيحًا.',
        required: 'حقل «{field}» مطلوب.',
        tooLong: 'الحد الأقصى لعدد الأحرف: {maximum}.',
    },
    fields: {
        date: 'التاريخ',
        email: 'البريد الإلكتروني',
        message: 'الرسالة',
        name: 'الاسم',
        people: 'عدد الأشخاص',
        phone: 'الهاتف',
        wishes: 'الطلبات',
    },
    hints: {
        date: '⁦DD/MM/YYYY⁩',
        email: 'بريدك الإلكتروني',
        wishes: 'مثلًا: الوقت، الأطباق، الحساسية',
    },
    privacy:
        'نستخدم بياناتك للتواصل معك فقط. اطّلع على <link>سياسة الخصوصية</link>.',
    refused: {
        notSent: 'لم يتم الإرسال. حاول مرة أخرى أو اتصل بنا.',
        signupCancelled: 'لم يكتمل اشتراكك. تواصل معنا إذا أردت الاشتراك.',
        signupFailed: 'لم يتم الاشتراك. حاول مرة أخرى لاحقًا.',
        tooMany: 'عدد الطلبات كبير. حاول مرة أخرى لاحقًا.',
    },
    send: {
        catering: 'إرسال الطلب',
        contact: 'إرسال',
        newsletter: 'اشترك',
    },
    thanks: {
        catering: 'سنتصل بك في أقرب وقت.',
        contact: 'سنتواصل معك في أقرب وقت.',
        newsletter:
            'بقيت خطوة واحدة! اضغط على الرابط في الرسالة التي نرسلها إليك. هل أنت مشترك من قبل؟ إذن لن تصلك رسالة ولا يلزمك فعل شيء.',
        title: 'شكرًا لك!',
        waiting:
            'وصلنا اشتراكك. ستصلك لاحقًا رسالة فيها رابط التأكيد. في الأيام المزدحمة قد تصل غدًا.',
    },
};
