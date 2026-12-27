import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'Enter a date as dd/mm/yyyy.',
        dateTooEarly: 'Choose a date from tomorrow onwards.',
        email: 'Enter a valid email address.',
        emailTooLong:
            'This email address is too long. Use one of no more than {maximum} characters.',
        number: 'Enter a number of 1 or more.',
        phone: 'Enter a valid phone number.',
        required: '{field} is required.',
        tooLong: 'Use no more than {maximum} characters.',
    },
    fields: {
        date: 'Date',
        email: 'Email address',
        message: 'Message',
        name: 'Name',
        people: 'Number of people',
        phone: 'Phone',
        wishes: 'Special requests',
    },
    hints: {
        date: 'dd/mm/yyyy',
        email: 'Your email address',
        wishes: 'E.g. time, dishes, allergies',
    },
    privacy:
        'We only use your details to contact you. See our <link>privacy policy</link>.',
    refused: {
        notSent: 'We couldn’t send this. Try again or give us a call.',
        signupCancelled:
            'Your sign-up didn’t go through. Contact us if you’d like to sign up.',
        signupFailed: 'We couldn’t sign you up. Please try again later.',
        tooMany: 'Too many requests. Please try again later.',
    },
    send: {
        catering: 'Send request',
        contact: 'Send',
        newsletter: 'Sign up',
    },
    thanks: {
        catering: 'We’ll call you as soon as we can.',
        contact: 'We’ll get back to you as soon as we can.',
        newsletter:
            'Almost done! Click the link in the email we’re sending you. Already on the list? Then you won’t get an email and there’s nothing to do.',
        title: 'Thank you!',
        waiting:
            'We’ve received your sign-up request. We’ll email you a confirmation link later. On busy days, it may arrive tomorrow.',
    },
};
