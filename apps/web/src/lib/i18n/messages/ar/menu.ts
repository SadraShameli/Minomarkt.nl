import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther: 'جرّب فلاتر أقل أو تصفح فئة أخرى.',
        filter: 'اختر فلترًا آخر.',
        word: 'جرّب كلمة أخرى.',
        wordOrClear: 'جرّب كلمة أخرى أو امسح الفلاتر.',
        wordOrFewer: 'جرّب كلمة أخرى أو فلاتر أقل.',
    },
    card: {
        about: 'عن {category}',
        failed: 'البحث لا يعمل الآن. حاول مرة أخرى بعد قليل.',
        less: 'اقرأ أقل',
        more: 'اقرأ المزيد',
        only: 'عرض فقط',
        orderDish: 'اطلب {dish}',
        sections: 'أقسام القائمة',
        unavailable: 'غير متوفر حاليًا',
        whole: 'القائمة كاملة',
        withExtra: 'مع {extra}',
        wordExample: 'جرّب كلمة أخرى، مثل دونر أو بيتزا.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, zero {عرض المكونات} one {عرض مكوّن واحد} two {عرض المكوّنين} few {عرض كل المكونات ({count})} many {عرض كل المكونات ({count})} other {عرض كل المكونات ({count})}}',
        allPizzas: 'كل أنواع البيتزا',
        bar: 'الفئة والفلاتر والبحث',
        both: 'كلاهما',
        categories: 'الفئات',
        category: 'الفئة',
        chosen: 'مختارة',
        closeSearch: 'إغلاق البحث',
        dishes: 'الأطباق',
        everything: 'الكل',
        failed: {
            text: 'حاول مرة أخرى بعد قليل أو اختر فئة.',
            title: 'البحث لا يعمل الآن',
        },
        fewerIngredients: 'عرض مكونات أقل',
        filters: 'الفلاتر',
        ingredients: 'المكونات',
        pages: 'صفحات الأطباق',
        pizzas: 'بيتزا',
        preference: 'التفضيل',
        removeFilter: 'إزالة الفلتر {filter}',
        search: 'ابحث عن طبق',
        several:
            '{count, plural, zero {{count} فئة} one {فئة واحدة} two {فئتان} few {{count} فئات} many {{count} فئة} other {{count} فئة}}',
        show: 'عرض {results}',
        showResults: 'عرض النتائج',
        side: 'البحث والاختيار',
        toCart: 'عرض السلة',
    },
    headings: {
        allergen: 'أطباق فيها مسبب حساسية مسجّل: {name}',
        category: 'اطلب {name}',
        ingredient: 'أطباق فيها {name}',
    },
    looking: 'عمّ تبحث؟',
    noDishes: 'لم نجد أطباقًا',
    orderPage: 'طلب الطعام',
    packages: {
        compose: 'كوّن وجبتك',
        none: 'لم نجد وجبات',
        pages: 'صفحات الوجبات',
        search: 'ابحث عن وجبة',
        snacks: 'بطاطا ومقبلات',
    },
};
