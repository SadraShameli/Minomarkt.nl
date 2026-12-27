import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'حساب کاربری',
    bar: {
        label: 'سفارش',
        order: 'سفارش آنلاین',
    },
    cart: 'سبد خرید',
    cartCount: '{count, plural, one {{count} محصول} other {{count} محصول}}',
    close: 'بستن',
    contact: 'تماس',
    footer: {
        follow: 'ما را دنبال کنید',
        navigation: 'منوی پایین سایت',
        partners: 'مرکز تحویل بسته',
        route: 'مسیریابی',
        visit: 'به ما سر بزنید',
    },
    home: '{shop}، رفتن به صفحه اصلی',
    language: {
        current: 'زبان: {language}',
        title: 'زبان',
    },
    menu: 'منو',
    navigation: 'منوی اصلی',
    search: 'جست‌وجو',
    seeAll: 'مشاهده همه',
    signIn: 'ورود',
    skip: 'رفتن به محتوا',
};
