import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'دیدن همهٔ پیشنهادها',
    badge: '{percent} تخفیف',
    bag: 'پاکتت را با پیشنهادهای امروز پر کن',
    coming: 'کوپن‌های بعدی',
    deal: 'پیشنهاد',
    discount: 'تخفیف',
    from: 'از {date}',
    label: 'پیشنهادها',
    left: '{days, plural, =0 {امروز آخرین روز است.} one {{days} روز مانده.} other {{days} روز مانده.}}',
    next: 'پیشنهاد بعدی',
    none: 'الان پیشنهادی نداریم. به‌زودی دوباره سر بزن.',
    period: {
        day: 'امروز',
        month: 'این ماه',
        week: 'این هفته',
    },
    previous: 'پیشنهاد قبلی',
    rail: '{count, plural, one {یک کوپن} =2 {دو کوپن} =3 {سه کوپن} other {{count} کوپن}} و {amount} تخفیف خوشامد',
    range: '{day} تا {to}',
    rangeOfMonths: '{from} تا {to}',
    see: 'دیدن غذا',
    today: 'فقط امروز.',
    until: 'معتبر تا {date}.',
    welcome: {
        applied: 'در سبد تو',
        code: 'کد تو',
        copied: 'کپی شد',
        copy: 'کپی کردن کد',
        first: 'سفارش اول',
        selected: 'انتخاب شد',
        tab: 'خوش آمدی',
        table: '{amount} تخفیف برای اولین سفارش آنلاینت',
        tag: 'اولین پاکت؟ {amount} تخفیف داری',
        tear: 'جدا کن و کپی کن',
        ticket: 'خوش آمدی! تخفیف برای اولین سفارش آنلاینت',
        used: 'استفاده شده',
        usedTitle: 'تخفیف خوشامدت قبلاً استفاده شده',
    },
};
