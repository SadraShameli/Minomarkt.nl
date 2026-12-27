import type { Translated } from '@minomarkt/shared/translated';

import type { frame as source } from '~/lib/i18n/messages/nl/frame';

export const frame: Translated<typeof source> = {
    account: 'الحساب',
    bar: {
        label: 'الطلب',
        order: 'اطلب عبر الإنترنت',
    },
    cart: 'سلة الطلبات',
    cartCount:
        '{count, plural, zero {لا منتجات} one {منتج واحد} two {منتجان} few {{count} منتجات} many {{count} منتجًا} other {{count} منتج}}',
    close: 'إغلاق',
    contact: 'اتصل بنا',
    footer: {
        follow: 'تابعنا',
        navigation: 'القائمة أسفل الموقع',
        partners: 'نقطة الطرود',
        route: 'الطريق إلينا',
        visit: 'زرنا',
    },
    home: '{shop}، إلى الصفحة الرئيسية',
    language: {
        current: 'اللغة: {language}',
        title: 'اللغة',
    },
    menu: 'القائمة',
    navigation: 'التنقل الرئيسي',
    search: 'بحث',
    seeAll: 'عرض الكل',
    signIn: 'تسجيل الدخول',
    skip: 'انتقل إلى المحتوى',
};
