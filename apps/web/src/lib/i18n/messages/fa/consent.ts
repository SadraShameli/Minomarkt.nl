import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'قبول می‌کنم',
    alwaysOn: 'همیشه روشن',
    choosePerKind: 'انتخاب جداگانه',
    chosen: 'آمار {statistics, select, true {روشن} other {خاموش}} و بازاریابی {marketing, select, true {روشن} other {خاموش}} است. هر وقت بخواهید می‌توانید اینجا تغییرش دهید.',
    chosenTitle: 'انتخاب شما',
    close: 'بستن',
    explanation: {
        afterYes: 'بقیه آمار و بازاریابی فقط بعد از موافقت شما شروع می‌شود.',
        anyTime:
            'اندازه‌گیری Cloudflare از همان ابتدا و بدون کوکی انجام می‌شود. هر وقت بخواهید می‌توانید تغییرش دهید.',
        untilRefused:
            'Google Analytics و ثبت منبع سفارش‌ها فعال‌اند تا وقتی که آن‌ها را رد کنید.',
    },
    kinds: {
        functional: {
            text: 'برای کار کردن سایت لازم است، مثل سبد خرید شما.',
            title: 'ضروری',
        },
        marketing: {
            text: 'برای نمایش تبلیغات، از جمله در سایت‌های دیگر، برایتان پروفایل می‌سازد، نقشه Google Maps را نشان می‌دهد و به Google اجازه می‌دهد بعد از سفارش از شما نظر بخواهد. این کارها فقط با موافقت شما شروع می‌شود.',
            title: 'بازاریابی',
        },
        statistics: {
            text: 'Google Analytics و ثبت منبع سفارش‌ها فعال‌اند تا وقتی که آن‌ها را رد کنید. Clarity، آمار Algolia و ضبط‌های Sentry فقط بعد از موافقت شما شروع می‌شوند.',
            title: 'آمار',
        },
    },
    next: 'بعدی',
    off: 'خاموش',
    on: 'روشن',
    open: 'مدیریت رضایت',
    policy: 'سیاست کوکی‌ها',
    previous: 'قبلی',
    progress: '{card} از {cards}',
    refuse: 'رد می‌کنم',
    save: 'ذخیره انتخاب',
    saved: 'انتخاب شما ذخیره شد. آمار {statistics, select, true {روشن} other {خاموش}} و بازاریابی {marketing, select, true {روشن} other {خاموش}} است. هر وقت بخواهید می‌توانید در صفحه سیاست کوکی‌ها تغییرش دهید.',
    switchSaved: 'ذخیره شد',
    title: 'ما از کوکی استفاده می‌کنیم',
    withoutScripts: 'بدون JavaScript نمی‌توانید اینجا انتخاب کنید.',
};
