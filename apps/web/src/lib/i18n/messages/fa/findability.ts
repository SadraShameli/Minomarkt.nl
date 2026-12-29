import type { Translated } from '@minomarkt/shared/translated';

import type { findability as source } from '~/lib/i18n/messages/nl/findability';

export const findability: Translated<typeof source> = {
    descriptions: {
        category:
            'انواع {name} را ببینید. آنلاین سفارش دهید و سفارشتان را از {shop} {town} تحویل بگیرید.',
        dish: 'از {shop} {town} آنلاین سفارش دهید و غذایتان را حضوری تحویل بگیرید.',
        tag: 'این‌ها غذاهای ما با برچسب «{name}» هستند.',
        term: {
            allergen:
                'ماده حساسیت‌زای ثبت‌شده در این غذاها: {name}. اگر حساسیت دارید، پیش از سفارش با ما تماس بگیرید.',
            diet: 'غذاهای ما را در دسته «{name}» ببینید. درباره نیازهای غذایی خاص، پیش از سفارش با ما صحبت کنید.',
            ingredient:
                'غذاهایی را ببینید که {name} در فهرست مواد اولیه‌شان آمده است. مواد اولیه و گزینه‌های هر غذا را بررسی کنید.',
        },
    },
    structured: {
        menu: 'منوی {shop}',
        parking: 'پارکینگ رایگان',
        restaurant:
            '{shop} {town}: پیتزا، دونر، برگر، کاپسالون و بشقاب‌های گریل حلال برای تحویل حضوری.',
        summary:
            '{shop} {town}: پیتزا، برگر و کاپسالون حلال برای تحویل حضوری، به‌همراه سوپرمارکت و خواربارفروشی ترکی و ایرانی با قصابی حلال.',
    },
    titles: {
        missing: 'صفحه پیدا نشد',
        order: 'سفارش {name} {town}',
        page: 'صفحه {page}',
        search: 'نتایج جستجو برای «{word}»',
    },
    town: 'در {city, select, Alkmaar {آلکمار} other {{city}}}',
};
