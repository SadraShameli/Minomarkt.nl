import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'بله، عضو می‌شوم',
        subject: 'عضویت در خبرنامه را تأیید کنید',
        text: 'خوشحالیم که خبرنامه ما را می‌خواهید! برای تأیید عضویت روی دکمه بزنید.',
        title: 'فقط یک کلیک دیگر',
    },
    received: {
        closing: 'با احترام،',
        preview: 'ممنون از پیامتان به {shop}.',
        subject: 'پیام شما رسید',
        text: 'ممنون از پیامتان به {shop}. پیام به دست ما رسید و خیلی زود به شما جواب می‌دهیم.',
    },
};
