import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'تاریخ را این‌طور بنویسید: روز/ماه/سال.',
        dateTooEarly: 'تاریخی از فردا به بعد انتخاب کنید.',
        email: 'یک ایمیل درست وارد کنید.',
        emailTooLong:
            'این ایمیل خیلی طولانی است. حداکثر تعداد حروف: {maximum}.',
        number: 'عددی از 1 به بالا وارد کنید.',
        phone: 'یک شماره تلفن درست وارد کنید.',
        required: '«{field}» لازم است.',
        tooLong: 'حداکثر تعداد حروف: {maximum}.',
    },
    fields: {
        date: 'تاریخ',
        email: 'ایمیل',
        message: 'پیام',
        name: 'نام',
        people: 'تعداد نفرات',
        phone: 'تلفن',
        wishes: 'خواسته‌ها',
    },
    hints: {
        date: 'روز/ماه/سال',
        email: 'ایمیل شما',
        wishes: 'مثلاً ساعت، غذاها، حساسیت‌ها',
    },
    privacy:
        'اطلاعات شما را فقط برای تماس با شما استفاده می‌کنیم. <link>سیاست حریم خصوصی</link> ما را ببینید.',
    refused: {
        notSent: 'ارسال نشد. دوباره امتحان کنید یا با ما تماس بگیرید.',
        signupCancelled:
            'ثبت‌نام شما انجام نشد. اگر می‌خواهید ثبت‌نام کنید، با ما تماس بگیرید.',
        signupFailed: 'ثبت‌نام انجام نشد. بعداً دوباره امتحان کنید.',
        tooMany: 'درخواست‌ها زیاد بود. بعداً دوباره امتحان کنید.',
    },
    send: {
        catering: 'ارسال درخواست',
        contact: 'ارسال',
        newsletter: 'عضویت',
    },
    thanks: {
        catering: 'خیلی زود با شما تماس می‌گیریم.',
        contact: 'خیلی زود به شما جواب می‌دهیم.',
        newsletter:
            'تقریباً تمام شد! روی لینک ایمیلی که برایتان می‌فرستیم بزنید. قبلاً عضو شده‌اید؟ پس ایمیلی نمی‌آید و لازم نیست کاری بکنید.',
        title: 'ممنون!',
        waiting:
            'ثبت‌نام شما رسید. ایمیل لینک تأیید کمی بعد می‌آید. در روزهای شلوغ، فردا.',
    },
};
