import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'Tak, zapisz mnie',
        subject: 'Potwierdź zapis do newslettera',
        text: 'Miło, że chcesz dostawać nasz newsletter! Kliknij przycisk, aby potwierdzić zapis.',
        title: 'Jeszcze jedno kliknięcie',
    },
    received: {
        closing: 'Pozdrawiamy,',
        preview: 'Dziękujemy za wiadomość do {shop}.',
        subject: 'Mamy Twoją wiadomość',
        text: 'Dziękujemy za wiadomość do {shop}. Dotarła do nas i odezwiemy się najszybciej, jak się da.',
    },
};
