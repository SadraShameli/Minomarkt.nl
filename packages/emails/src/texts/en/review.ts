import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'Review {dish}',
    google: 'Would you like to share your experience on Google too? It helps others find us.',
    googleButton: 'Write a review on Google',
    question: 'Will you tell us what you thought of it?',
    stop: 'You’re getting this email because you picked up an order from us. Don’t want any more review requests? <link>Unsubscribe</link>',
    subject: 'How was your order {number}?',
    text: 'Thanks for ordering from us. We’d love to know how it tasted.',
};
