import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'ابحث',
    all: 'الكل',
    allResults: 'عرض كل النتائج',
    categories: 'الفئات',
    chooseDish: 'اختر طبقًا أو فئة',
    clear: 'مسح',
    count:
        '{count, plural, zero {لا نتائج} one {نتيجة واحدة} two {نتيجتان} few {{count} نتائج} many {{count} نتيجة} other {{count} نتيجة}}',
    countFor:
        '{count, plural, zero {لا نتائج} one {نتيجة واحدة} two {نتيجتان} few {{count} نتائج} many {{count} نتيجة} other {{count} نتيجة}} عن «{word}»',
    failed:
        'البحث لا يعمل الآن. حاول مرة أخرى بعد قليل أو اختر طبقًا من القائمة.',
    favourites: 'المفضلة',
    findDish: 'ابحث عن طبق',
    groups: {
        articles: 'دليل الطعام',
        bundles: 'الباقات',
        pages: 'الصفحات',
        products: 'الأطباق',
    },
    kind: 'النوع',
    noAnswerFor: 'لا إجابة عن «{word}»',
    noDishes: 'لم نجد أطباقًا. جرّب كلمة أخرى مثل دونر أو بيتزا.',
    noneFor: 'لا نتائج عن «{word}»',
    noResults: 'لا توجد نتائج. جرّب كلمة أخرى مثل دونر أو بيتزا.',
    notAnswered: {
        text: 'حاول مرة أخرى بعد قليل، أو اختر طبقًا أو فئة من الأسفل.',
        title: 'البحث لا يعمل الآن',
    },
    onSite: 'ابحث في الموقع',
    otherWord: 'جرّب كلمة بحث أخرى',
    pager: 'صفحات: {title}',
    start: 'عمّ تبحث؟',
    suggestions: 'اقتراحات البحث',
    tryWord: 'جرّب كلمة بحث',
    words: {
        baklava: 'بقلاوة',
        burger: 'برغر',
        catering: 'تموين',
        kapsalon: 'Kapsalon',
        pizza: 'بيتزا',
        salad: 'سلطة',
        sandwich: 'ساندويتش',
        turkishPizza: 'بيتزا تركية',
    },
};
