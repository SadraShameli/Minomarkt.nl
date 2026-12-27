import type { stock as source } from '@minomarkt/emails/texts/nl/stock';
import type { Translated } from '@minomarkt/shared/translated';

export const stock: Translated<typeof source> = {
    back: {
        button: 'View dish',
        subject: 'You can order it again: {dish}',
        text: 'Good news: you can order this dish again.',
        title: 'Back on the menu',
    },
    confirm: {
        button: 'Confirm',
        expiry: 'This link works for another {period}.',
        subject: 'Confirm your stock alert: {dish}',
        text: 'Want to hear from us when this dish is back? Then confirm your email address.',
        title: 'Confirm your stock alert',
        why: 'You’re getting this email because someone asked for a stock alert with this email address. Wasn’t this you? Contact us if you keep getting these emails.',
    },
    confirmed: {
        subject: 'Your stock alert is on: {dish}',
        text: 'We’ll send you a message as soon as you can order this dish again.',
        title: 'Your stock alert is on',
    },
    stop: 'You’re getting this email because you asked for a stock alert with this email address. Don’t want this? <link>Unsubscribe</link>',
};
