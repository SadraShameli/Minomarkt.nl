import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'لم يُرسل أي طلب بعد. هل هذا مناسب؟',
        gone: 'لم يعد متاحًا',
        leave: 'العودة إلى طلبك',
        now: 'الآن:',
        was: 'سابقًا:',
    },
    collect:
        'أعلم أن عليّ استلام طلبي بنفسي. لا نقدم خدمة التوصيل. بإرسال طلبك فإنك توافق على <link>سياسة الخصوصية</link>.',
    details: {
        addresses: 'اختر عنوانًا محفوظًا',
        confirmation: 'سنرسل التأكيد إلى <strong>{email}</strong>.',
        firstName: 'الاسم الأول',
        lastName: 'اسم العائلة',
        news: 'سنرسل الرسائل عن طلبك إلى <strong>{email}</strong>.',
        otherAddress: 'عنوان آخر',
        title: 'بياناتك',
    },
    empty: 'أضف شيئًا إلى سلتك أولًا لإتمام الطلب.',
    noAnswer: {
        cash: 'حدث خطأ ما. حاول مرة أخرى. لست متأكدًا من وصول طلبك؟ اتصل بنا.',
        online: 'حدث خطأ ما. قبل أن تطلب مرة أخرى، تحقق مما إذا كان المبلغ قد خُصم.',
    },
    orders: 'إلى طلباتك',
    payment: 'الدفع',
    pickup: {
        day: 'التاريخ',
        full: '{time} (مكتمل الحجز)',
        gone: 'وقت الاستلام {time} لم يعد متاحًا. اختر وقتًا آخر.',
        note: 'ملاحظات',
        noteExample: 'مثلًا: إزالة الدهون الزائدة، فرم خشن، إلخ.',
        noTimes: 'لا توجد أوقات استلام الآن. <link>تواصل معنا.</link>',
        preorder:
            'يتضمن طلبك صنفًا بالطلب المسبق. لا يمكن استلامه إلا يوم {day}.',
        time: 'الوقت',
        timeChoice: 'اختر وقتًا',
        title: 'الاستلام',
    },
    steps: {
        details: 'بياناتك',
        filled: 'مكتمل',
        label: 'الخطوات',
        pickup: 'الاستلام',
    },
    summary: {
        change: 'عدّل سلتك',
        hide: 'إخفاء المنتجات',
        show: 'عرض المنتجات',
        title: 'طلبك',
    },
    testOrder: {
        button: 'إلى الأطباق',
        text: 'يمكنك الآن إرسال طلب تجريبي واحد.',
        title: 'طلب تجريبي',
    },
    title: 'إتمام الطلب',
};
