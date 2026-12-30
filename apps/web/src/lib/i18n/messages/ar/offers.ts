import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'شاهد كل العروض',
    badge: 'خصم {percent}',
    bag: 'املأ كيسك بعروض الآن',
    coming: 'القسائم القادمة',
    deal: 'عرض',
    discount: 'خصم',
    from: 'ابتداءً من {date}',
    label: 'العروض',
    left: '{days, plural, zero {اليوم هو آخر يوم.} one {بقي يوم واحد.} two {بقي يومان.} few {بقيت {days} أيام.} many {بقي {days} يومًا.} other {بقي {days} يوم.}}',
    next: 'العرض التالي',
    none: 'لا يوجد عرض الآن. عُد قريبًا.',
    period: {
        day: 'اليوم',
        month: 'هذا الشهر',
        week: 'هذا الأسبوع',
    },
    previous: 'العرض السابق',
    rail: '{count, plural, zero {بدون قسائم} one {قسيمة واحدة} two {قسيمتان} few {{count} قسائم} many {{count} قسيمة} other {{count} قسيمة}} وخصم ترحيبي {amount}',
    range: 'من {day} إلى {to}',
    rangeOfMonths: 'من {from} إلى {to}',
    see: 'شاهد الطبق',
    today: 'اليوم فقط.',
    until: 'صالح حتى {date}.',
    welcome: {
        applied: 'في سلتك',
        code: 'رمزك',
        copied: 'تم النسخ',
        copy: 'انسخ الرمز',
        first: 'الطلب الأول',
        selected: 'تم التحديد',
        tab: 'أهلًا بك',
        table: 'خصم {amount} على أول طلب لك عبر الإنترنت',
        tag: 'أول كيس؟ لك خصم {amount}',
        tear: 'اقطعها وانسخ',
        ticket: 'أهلًا بك! خصم على أول طلب لك عبر الإنترنت',
        used: 'مستعمل',
        usedTitle: 'لقد استعملت خصمك الترحيبي',
    },
};
