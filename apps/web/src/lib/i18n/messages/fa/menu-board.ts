import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =2 {افزودن هر دو به رسید} one {افزودن به رسید} other {افزودن هر {count} مورد به رسید}}',
        page: 'فقط این صفحه',
        screen: 'فقط این نما',
    },
    contents: {
        only: 'فقط {names}.',
        whole: 'کل منو در آن است.',
    },
    count: {
        both: '{screens} و {pages}',
        pages: '{count, plural, one {{count} صفحه} other {{count} صفحه}}',
        screens: '{count, plural, one {{count} نما} other {{count} نما}}',
    },
    download: {
        all: 'دانلود همه ({count})',
        allShort: 'همه ({count})',
        busy: 'یک لحظه، {done} از {count} آماده است',
        close: 'بستن',
        done: '{name} دانلود شد.',
        doneMany:
            '{count, plural, one {{count} فایل} other {{count} فایل}} دانلود شد، همه در {name}.',
        failed: 'دانلود بعضی فایل‌ها ناموفق بود',
        notMade: 'ساختن فایل از این نما ممکن نشد.',
        pages:
            'دانلود {count, plural, one {{count} صفحه} other {{count} صفحه}}',
        retry: 'دوباره امتحان کنید',
        screens:
            'دانلود {count, plural, one {{count} نما} other {{count} نما}}',
        signIn: 'برای دانلود وارد شوید',
        signInShort: 'ورود',
        some: 'دانلود {count} مورد',
        stop: 'توقف',
        stopped: 'متوقف شد، چیزی دانلود نشد.',
    },
    empty: 'فعلاً هیچ طرحی آماده نیست.',
    failed: 'منو بارگذاری نشد.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'اینترنت وصل نیست.',
        other: 'فایل ساخته نشد.',
        photo: 'یک عکس باز نمی‌شود.',
        photoOf: 'عکس {photo} باز نمی‌شود.',
        signedOut: 'از حساب کاربری‌تان خارج شده‌اید. صفحه را تازه کنید.',
    },
    files: {
        both: '{first} و {last}',
        ofKind: '⁦{count} {kind}⁩',
    },
    groups: {
        fold: 'برای تا کردن',
        print: 'برای چاپ',
        tv: 'برای تلویزیون',
    },
    introduction:
        'یک طرح انتخاب کنید و آن را برای تلویزیون یا چاپگر دانلود کنید. همیشه با قیمت‌های امروز.',
    jump: 'رفتن به',
    next: 'بعدی در {design}',
    onReceipt: 'در رسید',
    position: '{place} از {count}',
    previous: 'قبلی در {design}',
    receipt: {
        again: 'مثل دفعه قبل',
        clear: 'خالی کردن رسید',
        cleared: 'رسید خالی شد',
        count: '{count} مورد انتخاب شده',
        empty: 'خالی',
        formats: 'چاپ به‌صورت',
        hint:
            'هنوز خالی است. کنار یک طرح «{button}» را انتخاب کنید یا همه را یک‌جا دانلود کنید.',
        remove: 'حذف {name} از رسید',
        removed: '{name} از رسید حذف شد',
        title: 'رسید شما',
    },
    remove: {
        all: 'حذف از رسید',
        page: 'حذف این صفحه',
        screen: 'حذف این نما',
    },
    share: {
        pages:
            '{chosen} از {count, plural, one {{count} صفحه} other {{count} صفحه}}',
        screens:
            '{chosen} از {count, plural, one {{count} نما} other {{count} نما}}',
        wholePages:
            '{count, plural, one {{count} صفحه} other {هر {count} صفحه}}',
        wholeScreens:
            '{count, plural, one {{count} نما} other {هر {count} نما}}',
    },
    size: '<part>{count}،</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 تاشده',
        a4Portrait: 'A4 عمودی',
        a5Portrait: 'A5 عمودی',
        tv: '⁦1920 × 1080⁩',
    },
    theme: {
        dark: 'تیره',
        light: 'روشن',
        title: 'پس‌زمینه',
    },
    title: 'منوی تلویزیون و چاپ',
    view: 'دیدن {screen}',
    withoutScripts:
        'این صفحه برای نمایش منوها به JavaScript نیاز دارد. آن را فعال کنید و دوباره امتحان کنید.',
};
