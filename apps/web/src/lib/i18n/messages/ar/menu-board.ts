import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, zero {أضف إلى الإيصال} one {أضف إلى الإيصال} two {أضف الاثنين إلى الإيصال} few {أضف الكل إلى الإيصال ({count})} many {أضف الكل إلى الإيصال ({count})} other {أضف الكل إلى الإيصال ({count})}}',
        page: 'هذه الصفحة فقط',
        screen: 'هذه الشاشة فقط',
    },
    contents: {
        only: 'فقط {names}.',
        whole: 'القائمة كاملة موجودة هنا.',
    },
    count: {
        both: '{screens} و{pages}',
        pages:
            '{count, plural, zero {{count} صفحة} one {صفحة واحدة} two {صفحتان} few {{count} صفحات} many {{count} صفحة} other {{count} صفحة}}',
        screens:
            '{count, plural, zero {{count} شاشة} one {شاشة واحدة} two {شاشتان} few {{count} شاشات} many {{count} شاشة} other {{count} شاشة}}',
    },
    download: {
        all: 'تنزيل الكل ({count})',
        allShort: 'الكل ({count})',
        busy: 'لحظة من فضلك، اكتمل تجهيز {done} من {count}',
        close: 'إغلاق',
        done: 'تم تنزيل {name}.',
        doneMany:
            'تم تنزيل {count, plural, zero {{count} ملف} one {ملف واحد} two {ملفين} few {{count} ملفات} many {{count} ملفًا} other {{count} ملف}} ضمن {name}.',
        failed: 'تعذر تنزيل بعض الملفات',
        notMade: 'تعذر تحويل الشاشة إلى ملف.',
        pages:
            'تنزيل {count, plural, zero {{count} صفحة} one {صفحة واحدة} two {صفحتين} few {{count} صفحات} many {{count} صفحة} other {{count} صفحة}}',
        retry: 'حاول مرة أخرى',
        screens:
            'تنزيل {count, plural, zero {{count} شاشة} one {شاشة واحدة} two {شاشتين} few {{count} شاشات} many {{count} شاشة} other {{count} شاشة}}',
        signIn: 'سجّل الدخول للتنزيل',
        signInShort: 'تسجيل الدخول',
        some: 'تنزيل {count}',
        stop: 'إيقاف',
        stopped: 'تم الإيقاف، لم يُنزَّل شيء.',
    },
    empty: 'لا توجد تصاميم جاهزة الآن.',
    failed: 'تعذر تحميل القائمة.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'لا يوجد اتصال بالإنترنت.',
        other: 'تعذر إنشاء الملف.',
        photo: 'هناك صورة لا تظهر.',
        photoOf: 'صورة {photo} لا تظهر.',
        signedOut: 'انتهت جلستك. حدّث الصفحة.',
    },
    files: {
        both: '{first} و{last}',
        ofKind: '⁦{count} {kind}⁩',
    },
    groups: {
        fold: 'للطي',
        print: 'للطباعة',
        tv: 'للتلفاز',
    },
    introduction:
        'اختر تصميمًا ونزّله للتلفاز أو للطابعة. دائمًا بأسعار اليوم.',
    jump: 'انتقل إلى',
    next: 'التالي في {design}',
    onReceipt: 'في الإيصال',
    position: '{place} من {count}',
    previous: 'السابق في {design}',
    receipt: {
        again: 'مثل المرة السابقة',
        clear: 'إفراغ الإيصال',
        cleared: 'تم إفراغ الإيصال',
        count: 'تم اختيار {count}',
        empty: 'فارغ',
        formats: 'الطباعة بصيغة',
        hint:
            'لا يزال فارغًا. اختر «{button}» عند أحد التصاميم، أو نزّل الكل دفعة واحدة.',
        remove: 'إزالة {name} من الإيصال',
        removed: 'تمت إزالة {name} من الإيصال',
        title: 'إيصالك',
    },
    remove: {
        all: 'إزالة من الإيصال',
        page: 'إزالة هذه الصفحة',
        screen: 'إزالة هذه الشاشة',
    },
    share: {
        pages:
            '{chosen} من {count, plural, zero {{count} صفحة} one {صفحة واحدة} two {صفحتين} few {{count} صفحات} many {{count} صفحة} other {{count} صفحة}}',
        screens:
            '{chosen} من {count, plural, zero {{count} شاشة} one {شاشة واحدة} two {شاشتين} few {{count} شاشات} many {{count} شاشة} other {{count} شاشة}}',
        wholePages:
            '{count, plural, zero {{count} صفحة} one {صفحة واحدة} two {الصفحتان} few {كل الصفحات ({count})} many {كل الصفحات ({count})} other {كل الصفحات ({count})}}',
        wholeScreens:
            '{count, plural, zero {{count} شاشة} one {شاشة واحدة} two {الشاشتان} few {كل الشاشات ({count})} many {كل الشاشات ({count})} other {كل الشاشات ({count})}}',
    },
    size: '<part>{count}،</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 مطوية',
        a4Portrait: 'A4 عمودية',
        a5Portrait: 'A5 عمودية',
        tv: '⁦1920 × 1080⁩',
    },
    theme: {
        dark: 'داكنة',
        light: 'فاتحة',
        title: 'الخلفية',
    },
    title: 'قائمة التلفاز والطباعة',
    view: 'عرض {screen}',
    withoutScripts:
        'تحتاج هذه الصفحة إلى JavaScript لعرض القوائم. فعّله وحاول مرة أخرى.',
};
