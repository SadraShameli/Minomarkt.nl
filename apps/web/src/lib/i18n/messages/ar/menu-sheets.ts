import type { Translated } from '@minomarkt/shared/translated';

import type { menuSheets as source } from '~/lib/i18n/messages/nl/menu-sheets';

export const menuSheets: Translated<typeof source> = {
    address: 'العنوان',
    alsoOnCard: 'في القائمة أيضًا',
    alsoOrderVia: 'اطلب أيضًا عبر {service}',
    call: 'اتصل بنا',
    callNumber: 'اتصل على {phone}',
    chooseGlaze: 'اختر الصوص',
    continued: '{title} · تتمة',
    delivery: 'توصيل',
    deliveryVia: 'التوصيل عبر {service}',
    halal: 'حلال ⁦100%⁩',
    hours: {
        closed: 'مغلق',
        daily: 'يوميًا',
        pair: '{first} و{last}',
        title: 'أوقات العمل',
    },
    inStore: 'في المتجر',
    orderAndPickUp: 'اطلب واستلم',
    orderOnline: 'اطلب عبر الإنترنت واستلم',
    orOrderVia: 'أو اطلب عبر {service}',
    pickup: 'استلام',
    pickupOrVisit: 'استلم طلبك أو زرنا',
    pickupVia: 'الاستلام عبر {site}',
    price: {
        extra: '{choice} + {amount}',
        from: 'ابتداءً من',
        fromOf: '{dish} ابتداءً من',
        with: 'مع {side} + {amount}',
    },
    sides: {
        back: 'الوجه الخلفي',
        front: 'الوجه الأمامي',
        inside: 'الداخل',
        outside: 'الخارج',
    },
    tableCards: {
        grill: 'بطاقة المشاوي',
        kapsalon: 'بطاقة كبسالون',
    },
    titles: {
        more: 'المزيد',
        three: '{first}، {second} و{last}',
        two: '{first} و{last}',
    },
};
