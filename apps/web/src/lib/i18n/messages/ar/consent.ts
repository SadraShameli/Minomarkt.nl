import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'موافق',
    alwaysOn: 'مفعّلة دائمًا',
    chooseFirst: 'اختر أولًا «تفعيل» أو «إيقاف».',
    choosePerKind: 'اختر حسب النوع',
    chosen:
        'الإحصاءات {statistics, select, true {مفعّلة} other {متوقفة}}، والتسويق {marketing, select, true {مفعّل} other {متوقف}}. يمكنك التغيير هنا في أي وقت.',
    chosenTitle: 'اختيارك',
    close: 'إغلاق',
    explanation:
        'يعمل Google Analytics ومعرفة مصدر الطلبات إلى أن ترفض. أما بقية الإحصاءات والتسويق فلا تبدأ إلا بعد موافقتك. يمكنك التغيير في أي وقت.',
    kinds: {
        functional: {
            text: 'ضرورية لعمل الموقع، مثل سلة طلباتك.',
            title: 'ضرورية',
        },
        marketing: {
            text:
                'ينشئ ملفًا للإعلانات، على مواقع أخرى أيضًا، ويعرض خرائط Google ويتيح لـ Google أن يطلب تقييمك بعد الطلب. لا يبدأ إلا بعد موافقتك.',
            title: 'التسويق',
        },
        statistics: {
            text:
                'يعمل Google Analytics ومعرفة مصدر الطلبات إلى أن ترفض. أما Clarity وقياسات Algolia وتسجيلات Sentry فلا تبدأ إلا بعد موافقتك.',
            title: 'الإحصاءات',
        },
    },
    next: 'التالي',
    off: 'إيقاف',
    on: 'تفعيل',
    open: 'إدارة الموافقة',
    policy: 'سياسة الكوكيز',
    previous: 'السابق',
    progress: '{card} من {cards}',
    refuse: 'رفض',
    save: 'حفظ الاختيار',
    saved:
        'تم حفظ اختيارك. الإحصاءات {statistics, select, true {مفعّلة} other {متوقفة}}، والتسويق {marketing, select, true {مفعّل} other {متوقف}}. يمكنك التغيير في أي وقت من صفحة سياسة الكوكيز.',
    switchSaved: 'تم الحفظ',
    title: 'نستخدم الكوكيز',
    withoutScripts: 'لا يمكنك الاختيار هنا دون JavaScript.',
};
