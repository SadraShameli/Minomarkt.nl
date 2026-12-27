import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'جست‌وجو',
    all: 'همه',
    allResults: 'دیدن همه نتیجه‌ها',
    categories: 'دسته‌ها',
    chooseDish: 'یک غذا یا دسته انتخاب کنید',
    clear: 'پاک کردن',
    count: '{count, plural, one {{count} نتیجه} other {{count} نتیجه}}',
    countFor:
        '{count, plural, one {{count} نتیجه} other {{count} نتیجه}} برای «{word}»',
    failed:
        'جست‌وجو فعلاً کار نمی‌کند. کمی بعد دوباره امتحان کنید یا از منو غذایی انتخاب کنید.',
    favourites: 'محبوب‌ها',
    findDish: 'جست‌وجوی غذا',
    groups: {
        articles: 'راهنمای غذا',
        bundles: 'پک‌ها',
        pages: 'صفحه‌ها',
        products: 'غذاها',
    },
    kind: 'نوع',
    noAnswerFor: 'پاسخی برای «{word}» نیامد',
    noDishes: 'غذایی پیدا نشد. کلمه دیگری مثل دونر یا پیتزا را امتحان کنید.',
    noneFor: 'نتیجه‌ای برای «{word}» پیدا نشد',
    noResults:
        'نتیجه‌ای پیدا نشد. کلمه دیگری مثل دونر یا پیتزا را امتحان کنید.',
    notAnswered: {
        text: 'کمی بعد دوباره امتحان کنید یا از پایین یک غذا یا دسته انتخاب کنید.',
        title: 'جست‌وجو فعلاً کار نمی‌کند',
    },
    onSite: 'جست‌وجو در سایت',
    otherWord: 'کلمه دیگری را امتحان کنید',
    pager: 'صفحه‌ها: {title}',
    start: 'دنبال چه می‌گردید؟',
    suggestions: 'پیشنهادهای جست‌وجو',
    tryWord: 'یک کلمه را امتحان کنید',
    words: {
        baklava: 'باقلوا',
        burger: 'برگر',
        catering: 'کیترینگ',
        kapsalon: 'کاپسالون',
        pizza: 'پیتزا',
        salad: 'سالاد',
        sandwich: 'ساندویچ',
        turkishPizza: 'پیتزای ترکی',
    },
};
