import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: '{count, plural, one {{count} محصول} other {{count} محصول}} دوباره اضافه شد.',
        apart: 'محصولات {name} جداگانه و بدون تخفیف پک در سبد خریدتان است.',
        notAdded: '{name} اضافه نشد.',
        notAsPackage: '{name} را نمی‌شود به‌صورت پک اضافه کرد.',
        nothing: 'هیچ محصولی از این سفارش دوباره اضافه نشد.',
        notPossible: 'این سفارش را نمی‌شود دوباره ثبت کرد.',
        seeDish: 'مشاهده {name}',
        seePackage: 'مشاهده پک',
        skipped: 'بعضی محصولات موجود نبود و اضافه نشد: {names}',
    },
    count: '<number>{count}</number> {count, plural, one {محصول} other {محصول}}',
    coupon: {
        apply: 'اعمال',
        label: 'کد تخفیف',
        missing: 'کد تخفیف را وارد کنید.',
    },
    couponFor:
        'کد تخفیف {code} برای {pieces, plural, one {{pieces} محصول} other {{pieces} محصول}}',
    dish: 'غذا',
    empty: {
        button: 'سفارش غذا',
        text: 'از غذاهای ما یک چیز خوشمزه انتخاب کنید.',
    },
    extras: 'کنارش می‌چسبد',
    favourites: 'غذاهای محبوب',
    goOn: 'ادامه خرید',
    line: {
        amount: 'تعداد {name}',
        change: 'تغییر',
        changeName: 'تغییر: {name}',
        pickupOn: 'تحویل: {day}',
        pieces: 'تعداد: {pieces}',
        remove: 'حذف {name}',
        removePackage: 'حذف پک {name}',
        saving: '<sum>⁦{amount}⁩</sum> صرفه‌جویی',
    },
    notices: {
        points: 'امتیاز Mino شما تغییر کرده است. تخفیفتان را بررسی کنید.',
        unpaid: 'هزینه این سفارش هنوز پرداخت نشده است.',
    },
    overview: {
        checkOut: 'ثبت سفارش',
        firstPickup: 'نزدیک‌ترین زمان تحویل: {day} · {time}',
        noServiceCosts: 'تحویل حضوری بدون هزینه خدمات',
        noTimes: 'زمانی در دسترس نیست. <link>با ما تماس بگیرید.</link>',
        title: 'خلاصه سفارش',
    },
    packages: 'پک‌های ما را ببینید',
    placed: 'مشاهده سفارش',
    points: {
        guest: 'با حساب کاربری، با هر سفارش امتیاز Mino می‌گیرید.',
        guestEarns:
            'با حساب کاربری، از این سفارش <points>{earned}</points> {earned, plural, one {امتیاز Mino} other {امتیاز Mino}} (<sum>⁦{amount}⁩</sum>) می‌گیرید.',
        memberEarns:
            'از این سفارش <points>{earned}</points> {earned, plural, one {امتیاز Mino} other {امتیاز Mino}} (<sum>⁦{amount}⁩</sum>) می‌گیرید.',
        needed: '<points>{needed}</points> {needed, plural, one {امتیاز} other {امتیاز}} دیگر تا <sum>⁦{amount}⁩</sum> تخفیف',
        progress: 'امتیازهای جمع‌شده برای تخفیف Mino',
        progressValue:
            '{balance} از {goal} {goal, plural, one {امتیاز} other {امتیاز}}',
        signIn: 'ورود یا ساخت حساب کاربری',
        spend: 'استفاده از امتیاز',
        spendable:
            '{balance} {balance, plural, one {امتیاز Mino} other {امتیاز Mino}} دارید. آن را به <sum>⁦{amount}⁩</sum> تخفیف تبدیل کنید.',
    },
    retry: 'دوباره امتحان کنید',
    updated:
        'سبد خرید به‌روز شد: {count, plural, one {{count} محصول} other {{count} محصول}}، جمع کل ⁦{total}⁩',
    welcome: {
        applied: 'تخفیف خوش‌آمد در سبد خریدتان هست.',
        available: 'خودش در سبد خرید اعمال می‌شود.',
        conditions: {
            first: 'برای اولین سفارش آنلاین شما از Mino.',
            last: 'فقط برای سفارش آنلاین با تحویل حضوری؛ هم‌زمان با کدهای تخفیف دیگر قابل استفاده نیست.',
            minimum: 'حداقل مبلغ خرید محصولات: ⁦{amount}⁩',
            until: 'معتبر تا پایان {date}.',
        },
        copied: 'کپی شد',
        copy: 'کپی',
        discount: 'تخفیف',
        label: '⁦{amount}⁩ تخفیف',
        orCode: 'یا از این کد استفاده کنید',
        order: 'غذایتان را انتخاب کنید',
        selected: 'انتخاب شد',
        title: 'به Mino خوش آمدید',
        toCart: 'مشاهده سبد خرید',
        used: 'تخفیف خوش‌آمد فقط برای اولین سفارش آنلاین است.',
    },
};
