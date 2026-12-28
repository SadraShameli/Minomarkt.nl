import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'الكل',
    count: '{count, plural, zero {لا مقالات} one {مقال واحد} two {مقالان} few {{count} مقالات} many {{count} مقالًا} other {{count} مقال}}',
    minutes: 'قراءة {minutes} د',
    noAnswer: 'البحث لا يعمل الآن. حاول مرة أخرى بعد قليل.',
    none: 'لم نجد مقالات',
    otherFilter: 'اختر فلترًا آخر.',
    otherWord: 'جرّب كلمة أخرى.',
    otherWordOrFilter: 'جرّب كلمة أخرى أو امسح الفلاتر.',
    pager: 'صفحات المقالات',
    search: 'ابحث عن مقال',
    topic: 'الموضوع',
};
