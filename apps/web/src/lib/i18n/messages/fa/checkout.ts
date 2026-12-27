import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'هنوز چیزی سفارش داده نشده است. همین‌طور خوب است؟',
        gone: 'حذف شد',
        leave: 'برگشت به سفارش',
        now: 'الان:',
        was: 'قبلاً:',
    },
    collect:
        'می‌دانم که باید سفارشم را خودم تحویل بگیرم. ما ارسال نداریم. با ثبت سفارش، <link>سیاست حریم خصوصی</link> ما را می‌پذیرید.',
    details: {
        addresses: 'یک آدرس ذخیره‌شده انتخاب کنید',
        confirmation: 'تأیید سفارش به <email>{email}</email> فرستاده می‌شود.',
        firstName: 'نام',
        lastName: 'نام خانوادگی',
        news: 'پیام‌های سفارشتان به <email>{email}</email> فرستاده می‌شود.',
        otherAddress: 'آدرس دیگر',
        title: 'اطلاعات شما',
    },
    empty: 'اول چیزی به سبد خرید اضافه کنید، بعد سفارش را ثبت کنید.',
    noAnswer: {
        cash: 'مشکلی پیش آمد. دوباره امتحان کنید. مطمئن نیستید سفارشتان به ما رسیده؟ به ما زنگ بزنید.',
        online: 'مشکلی پیش آمد. پیش از سفارش دوباره، ببینید پولی از حسابتان کم شده است یا نه.',
    },
    orders: 'سفارش‌های شما',
    payment: 'پرداخت',
    pickup: {
        day: 'تاریخ',
        full: '{time} (پر)',
        gone: 'زمان تحویل {time} دیگر در دسترس نیست. زمان دیگری انتخاب کنید.',
        note: 'توضیحات',
        noteExample: 'مثلاً بدون چربی، گوشت درشت چرخ‌شده و غیره.',
        noTimes: 'الان زمانی برای تحویل نیست. <link>با ما تماس بگیرید.</link>',
        preorder:
            'در سفارشتان یک پیش‌سفارش هست. فقط {day} می‌توانید آن را تحویل بگیرید.',
        time: 'ساعت',
        timeChoice: 'ساعت را انتخاب کنید',
        title: 'تحویل حضوری',
    },
    pickupWindow:
        'هنگام ثبت سفارش، زمان تحویل را در بازه‌های {slot, plural, one {{slot} دقیقه} other {{slot} دقیقه}}‌ای انتخاب می‌کنید؛ زودترین زمان {lead, plural, one {{lead} دقیقه} other {{lead} دقیقه}} پس از سفارش و حداکثر تا {days, plural, one {{days} روز} other {{days} روز}} بعد.',
    pointsGone:
        'امتیاز Mino شما همین الان تغییر کرد و برای این تخفیف کافی نیست. تخفیف را برداشتیم؛ مبلغ را ببینید و سفارش را دوباره ثبت کنید.',
    steps: {
        details: 'اطلاعات',
        filled: 'پر شده',
        label: 'مراحل',
        pickup: 'تحویل',
    },
    summary: {
        change: 'تغییر سبد خرید',
        hide: 'پنهان کردن محصولات',
        show: 'نمایش محصولات',
        title: 'سفارش شما',
    },
    testOrder: {
        button: 'رفتن به غذاها',
        text: 'حالا می‌توانید یک سفارش آزمایشی ثبت کنید.',
        title: 'سفارش آزمایشی',
    },
    title: 'ثبت سفارش',
};
