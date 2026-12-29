import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'موافق',
    alwaysOn: 'مفعّلة دائمًا',
    choosePerKind: 'اختر حسب النوع',
    chosen: 'الإحصاءات {statistics, select, true {مفعّلة} other {متوقفة}}، والتسويق {marketing, select, true {مفعّل} other {متوقف}}. يمكنك التغيير هنا في أي وقت.',
    chosenTitle: 'اختيارك',
    close: 'إغلاق',
    explanation: {
        afterYes: 'أما بقية الإحصاءات والتسويق فلا تبدأ إلا بعد موافقتك.',
        anyTime:
            'يبدأ قياس Cloudflare فورًا، دون ملفات ارتباط. يمكنك التغيير في أي وقت.',
        untilRefused:
            'نستخدم Google Analytics ونتتبّع مصدر الطلبات إلى أن ترفض ذلك.',
    },
    kinds: {
        functional: {
            text: 'ضرورية لعمل الموقع، مثل سلة طلباتك.',
            title: 'ضرورية',
        },
        marketing: {
            text: 'ينشئ ملفًا للإعلانات، على مواقع أخرى أيضًا، ويعرض خرائط Google ويتيح لـ Google أن يطلب تقييمك بعد الطلب. لا يبدأ إلا بعد موافقتك.',
            title: 'التسويق',
        },
        statistics: {
            text: 'نستخدم Google Analytics ونتتبّع مصدر الطلبات إلى أن ترفض ذلك. أما Clarity وقياسات Algolia وتسجيلات Sentry فلا تبدأ إلا بعد موافقتك.',
            title: 'الإحصاءات',
        },
    },
    next: 'التالي',
    off: 'إيقاف',
    on: 'تفعيل',
    open: 'إدارة الموافقة',
    policy: 'سياسة ملفات الارتباط',
    previous: 'السابق',
    progress: '{card} من {cards}',
    refuse: 'رفض',
    save: 'حفظ الاختيار',
    saved: 'تم حفظ اختيارك. الإحصاءات {statistics, select, true {مفعّلة} other {متوقفة}}، والتسويق {marketing, select, true {مفعّل} other {متوقف}}. يمكنك التغيير في أي وقت من صفحة سياسة ملفات الارتباط.',
    switchSaved: 'تم الحفظ',
    title: 'نستخدم ملفات الارتباط',
    withoutScripts: 'لا يمكنك الاختيار هنا دون JavaScript.',
};
