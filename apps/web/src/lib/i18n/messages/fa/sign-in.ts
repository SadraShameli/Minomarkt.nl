import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'چند آدرس ذخیره کنید تا سریع‌تر سفارش دهید.',
            title: 'آدرس‌ها',
        },
        points: {
            text: 'با هر سفارش امتیاز Mino بگیرید و آن را به تخفیف تبدیل کنید.',
            title: 'امتیاز Mino',
        },
        saved: {
            text: 'غذاهای مورد علاقه‌تان را ذخیره کنید تا دفعه بعد زود پیدایشان کنید.',
            title: 'علاقه‌مندی‌ها',
        },
        title: 'با حساب کاربری',
    },
    needsScripts:
        'این صفحه برای حساب شما به JavaScript نیاز دارد. آن را روشن کنید و دوباره امتحان کنید.',
};
