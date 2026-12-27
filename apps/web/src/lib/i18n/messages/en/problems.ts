import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'This email address already belongs to another account. Your email address hasn’t changed.',
        addressInUseGoogle:
            'There’s already an account with this email address. Sign in with a link by email, then connect Google in your details.',
        askLater: 'Too many requests. Please try again later.',
        deadLink:
            'This link is invalid or has already been used. Request a new one.',
        googleInUse: 'This Google account already belongs to another account.',
        googleUnconfirmed: 'Google didn’t give us a verified email address.',
        messageOff: 'We can’t send this email right now. Please contact us.',
        messageOffSignIn:
            'We can’t email you a sign-in link right now. Sign in with your password or with Google.',
        noMailToday:
            'We can’t send any more account emails today. Please try again tomorrow.',
        noMailTodayPassword:
            'We can hardly send any account emails today. If you don’t get an email, please try again tomorrow.',
        noMailTodaySignIn:
            'We can’t email you a sign-in link today. Sign in with your password or with Google, or try again tomorrow.',
        otherCustomer:
            'You’re now signed in with another account. Nothing has been saved.',
        passwordTooShort: 'Use at least {minimum} characters.',
        postcodeInvalid: 'This postcode isn’t valid.',
        postcodeUnavailable:
            'Address search isn’t working right now. Please fill in your street and city yourself.',
        postcodeUnknown: 'Address not found.',
        signInFailed:
            'This email address or password isn’t right. You can also sign in with a link by email or with Google.',
        signInFailedGoogle:
            'Signing in with Google didn’t work. Try again or choose another way.',
        staffAddress: 'Please sign in at the address for staff.',
        tooManySignIns:
            'Too many sign-in attempts. Please try again in a few minutes.',
        wrongPassword: 'This password isn’t right. Please try again.',
    },
};
