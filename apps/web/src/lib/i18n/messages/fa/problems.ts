import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'این ایمیل مال یک حساب دیگر است. ایمیل شما تغییر نکرده است.',
        addressInUseGoogle:
            'با این ایمیل یک حساب وجود دارد. با لینک ایمیلی وارد شوید و بعد Google را در بخش اطلاعات خود وصل کنید.',
        askLater: 'درخواست‌ها خیلی زیاد بود. بعداً دوباره امتحان کنید.',
        deadLink:
            'این لینک معتبر نیست یا قبلاً استفاده شده است. لینک جدید بخواهید.',
        googleInUse: 'این حساب Google به یک حساب دیگر وصل است.',
        googleUnconfirmed: 'Google ایمیل تأییدشده‌ای به ما نداد.',
        messageOff:
            'الان نمی‌توانیم این ایمیل را بفرستیم. لطفاً با ما تماس بگیرید.',
        messageOffSignIn:
            'الان نمی‌توانیم لینک ورود بفرستیم. با رمز عبور یا Google وارد شوید.',
        noMailToday:
            'امروز دیگر نمی‌توانیم ایمیل حساب بفرستیم. فردا دوباره امتحان کنید.',
        noMailTodayPassword:
            'امروز تقریباً نمی‌توانیم ایمیل حساب بفرستیم. اگر ایمیلی نرسید، فردا دوباره امتحان کنید.',
        noMailTodaySignIn:
            'امروز نمی‌توانیم لینک ورود برایتان بفرستیم. با رمز عبور یا Google وارد شوید، یا فردا دوباره امتحان کنید.',
        otherCustomer:
            'در این فاصله با حساب دیگری وارد شده‌اید. چیزی ذخیره نشد.',
        passwordTooShort: 'حداقل {minimum} نویسه وارد کنید.',
        postcodeInvalid: 'کد پستی درست نیست.',
        postcodeUnavailable:
            'جستجوی آدرس الان کار نمی‌کند. خیابان و شهر را خودتان وارد کنید.',
        postcodeUnknown: 'آدرس پیدا نشد.',
        signInFailed:
            'ایمیل یا رمز عبور درست نیست. می‌توانید با لینک ایمیلی یا Google هم وارد شوید.',
        signInFailedGoogle:
            'ورود با Google انجام نشد. دوباره امتحان کنید یا راه دیگری انتخاب کنید.',
        staffAddress: 'از صفحه مخصوص کارکنان وارد شوید.',
        tooManySignIns:
            'تلاش برای ورود خیلی زیاد بود. چند دقیقه دیگر دوباره امتحان کنید.',
        wrongPassword: 'رمز عبور درست نیست. دوباره امتحان کنید.',
    },
};
