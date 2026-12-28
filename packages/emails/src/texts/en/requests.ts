import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'Yes, sign me up',
        subject: 'Confirm your newsletter sign-up',
        text: 'Great that you’d like our newsletter! Click the button to confirm your sign-up.',
        title: 'Just one more click',
    },
    received: {
        closing: 'Kind regards,',
        preview: 'Thanks for your message to {shop}.',
        subject: 'We’ve got your message',
        text: 'Thanks for your message to {shop}. It has reached us and we’ll get back to you as soon as we can.',
    },
};
