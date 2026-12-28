import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'Так, підписатися',
        subject: 'Підтвердьте підписку на розсилку',
        text: 'Раді, що ви хочете отримувати нашу розсилку! Натисніть кнопку, щоб підтвердити підписку.',
        title: 'Ще один клік',
    },
    received: {
        closing: 'З повагою,',
        preview: 'Дякуємо за повідомлення для {shop}.',
        subject: 'Ми отримали ваше повідомлення',
        text: 'Дякуємо за повідомлення для {shop}. Воно надійшло, і ми зв’яжемося з вами якнайшвидше.',
    },
};
