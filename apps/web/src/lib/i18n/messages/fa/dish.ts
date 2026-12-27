import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'بخشی از این پک',
        several: 'بخشی از این پک‌ها',
    },
    kinds: {
        ayran: '{count, plural, one {{count} دوغ} other {{count} دوغ}}',
        baklava:
            '{count, plural, one {{count} پرس باقلوا} other {{count} پرس باقلوا}}',
        burger: '{count, plural, one {{count} برگر} other {{count} برگر}}',
        cola: '{count, plural, one {{count} کولا} other {{count} کولا}}',
        dish: '{count, plural, one {{count} غذا} other {{count} غذا}}',
        drink: '{count, plural, one {{count} نوشیدنی} other {{count} نوشیدنی}}',
        fries:
            '{count, plural, one {{count} سیب‌زمینی سرخ‌کرده} other {{count} سیب‌زمینی سرخ‌کرده}}',
        friesOorlog:
            '{count, plural, one {{count} پاتات اورلوخ} other {{count} پاتات اورلوخ}}',
        kapsalon:
            '{count, plural, one {{count} کاپسالون} other {{count} کاپسالون}}',
        nuggets:
            '{count, plural, =1 {ناگت مرغ} one {{count} ناگت مرغ} other {{count} ناگت مرغ}}',
        pizza: '{count, plural, one {{count} پیتزا} other {{count} پیتزا}}',
        platter:
            '{count, plural, one {{count} بشقاب گریل} other {{count} بشقاب گریل}}',
        salad: '{count, plural, one {{count} سالاد} other {{count} سالاد}}',
        turkishPizza:
            '{count, plural, one {{count} لاهماجون} other {{count} لاهماجون}}',
        wings: '{count, plural, one {{count} بال مرغ} other {{count} بال مرغ}}',
        wrap: '{count, plural, one {{count} رپ} other {{count} رپ}}',
        wrapOrBun:
            '{count, plural, one {{count} رپ یا ساندویچ} other {{count} رپ یا ساندویچ}}',
    },
    morePackages: 'پک‌های بیشتر',
    photo: 'عکس {number}',
    photos: 'عکس‌ها',
    pickup: {
        collect: {
            text: 'غذای شما گرم و آماده است: {place}. پارکینگ رایگان است.',
            title: 'غذای خود را تحویل بگیرید',
        },
        compose:
            'برای هر غذا گزینه‌های خود را انتخاب کنید. بعد کل پک در سبد خرید شما قرار می‌گیرد.',
        composeTitle: 'این پک را بچینید',
        halal: {
            text: 'همه گوشت‌های ما حلال است و هر روز تازه آماده می‌شود.',
            title: '100% حلال',
        },
        moment: 'زمان تحویل را انتخاب کنید',
        order: {
            text: 'کل پک را یک‌جا در سبد خرید می‌گذارید.',
            title: 'این پک را سفارش دهید',
        },
        title: 'تحویل حضوری چطور است',
    },
    productNumber: 'شماره محصول: {number}',
    receipt: {
        apart: 'سفارش جداگانه',
        price: 'قیمت پک',
        saving: 'صرفه‌جویی پک',
        title: 'جزئیات قیمت',
    },
    related: 'شاید این‌ها را هم دوست داشته باشید',
    reviews: {
        about:
            'همه می‌توانند نظر بنویسند. ما هر نظر را پیش از انتشار می‌خوانیم. اگر «خریدار تأییدشده» کنار آن باشد، از روی سفارش دیده‌ایم که نویسنده این غذا را خریده است. در نظرهای دیگر این را بررسی نکرده‌ایم. امتیاز، میانگین همه نظرهای تأییدشده‌ای است که ستاره دارند.',
        account: 'نظر شما با نام حساب کاربری‌تان نمایش داده می‌شود.',
        agree: 'با ثبت نظر، <link>سیاست حریم خصوصی</link> ما را می‌پذیرید.',
        answer: 'پاسخ ما',
        average: 'میانگین {score} از 5 ستاره',
        buyer: 'خریدار تأییدشده',
        count: '{count, plural, one {{count} نظر} other {{count} نظر}}',
        fields: {
            email: 'آدرس ایمیل خود را وارد کنید.',
            name: 'نام خود را وارد کنید.',
            stars: 'تعداد ستاره‌ها را انتخاب کنید.',
            text: 'نظر خود را بنویسید.',
        },
        google: 'در Google به ما امتیاز دهید',
        none: 'هنوز نظری نیست. اولین نظر را شما بنویسید.',
        send: 'ارسال نظر',
        stars: '{count, plural, one {{count} ستاره} other {{count} ستاره}}',
        starsOf: '{stars} از 5 ستاره',
        thanks: 'از نظر شما ممنونیم! ما هر نظر را پیش از انتشار بررسی می‌کنیم.',
        title: 'نظرها',
        tooLong: 'حداکثر {maximum} نویسه بنویسید.',
        tooMany:
            'در یک ساعت گذشته چند نظر فرستاده‌اید. بعداً دوباره امتحان کنید.',
        unknownName: 'مشتری',
        what: 'چطور بود؟',
        write: 'نظر بنویسید',
        yours: 'امتیاز شما',
    },
    usage: 'روش مصرف',
};
