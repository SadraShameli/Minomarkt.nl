import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'البريد الإلكتروني',
        hide: 'إخفاء<field> كلمة المرور</field>',
        show: 'إظهار<field> كلمة المرور</field>',
    },
    home: 'الرئيسية',
    toHome: 'العودة إلى الصفحة الرئيسية',
    views: {
        categories: 'الفئات',
        contents: 'المحتويات',
        dishes: 'الأطباق',
        moreAbout: 'المزيد عن {name}',
        nextArticles: 'المقالات التالية',
        nextDish: 'الطبق التالي',
        nextPhotos: 'الصور التالية',
        nextReview: 'التقييم التالي',
        order: 'اطلب<dish> {dish}</dish>',
        photos: 'الصور',
        placeOf: '{name}، {place} من {count}',
        previousArticles: 'المقالات السابقة',
        previousDish: 'الطبق السابق',
        previousPhotos: 'الصور السابقة',
        previousReview: 'التقييم السابق',
        rateUs: 'قيّمنا على Google',
        slicesLeft:
            'بقي من {dish, select, baklava {البقلاوة} turkish {البيتزا التركية} other {البيتزا}}: {count, plural, zero {لا شيء} one {قطعة واحدة} two {قطعتان} few {{count} قطع} many {{count} قطعة} other {{count} قطعة}}',
        takeSlice:
            'خذ قطعة {dish, select, baklava {بقلاوة} turkish {بيتزا تركية} other {بيتزا}}',
    },
};
