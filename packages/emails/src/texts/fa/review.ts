import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'نظر درباره {dish}',
    google: 'دوست دارید تجربه‌تان را در Google هم بنویسید؟ این‌طوری دیگران راحت‌تر پیدایمان می‌کنند.',
    googleButton: 'نوشتن نظر در Google',
    question: 'به ما می‌گویید چطور بود؟',
    stop: 'این ایمیل را می‌گیرید چون سفارشی از ما تحویل گرفته‌اید. دیگر درخواست نظر نمی‌خواهید؟ <link>لغو اشتراک</link>',
    subject: 'سفارش {number} چطور بود؟',
    text: 'ممنون که از ما سفارش دادید. دوست داریم بدانیم خوشمزه بود یا نه.',
};
