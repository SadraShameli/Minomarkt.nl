import type { Translated } from '@minomarkt/shared/translated';

import type { articles as source } from '~/lib/i18n/messages/nl/articles';

export const articles: Translated<typeof source> = {
    all: 'همه',
    count: '{count, plural, one {{count} مقاله} other {{count} مقاله}}',
    minutes: '{minutes} دقیقه مطالعه',
    noAnswer: 'جست‌وجو فعلاً کار نمی‌کند. کمی بعد دوباره امتحان کنید.',
    none: 'مقاله‌ای پیدا نشد',
    otherFilter: 'فیلتر دیگری انتخاب کنید.',
    otherWord: 'کلمه دیگری را امتحان کنید.',
    otherWordOrFilter: 'کلمه دیگری را امتحان کنید یا فیلترها را پاک کنید.',
    pager: 'صفحه‌های مقاله‌ها',
    search: 'جست‌وجوی مقاله',
    topic: 'موضوع',
};
