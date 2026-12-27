import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Save several addresses to check out faster.',
            title: 'Addresses',
        },
        points: {
            text: 'Earn Mino Points with every order and swap them for a discount.',
            title: 'Mino Points',
        },
        saved: {
            text: 'Save your favourite dishes so you can quickly find and order them later.',
            title: 'Favourites',
        },
        title: 'With an account',
    },
    card: {
        forgotten: 'Forgot your password?',
        google: 'Continue with Google',
        next: 'Continue',
        nextText: 'We’ll email you a link to sign in or create an account.',
        orByEmail: 'or with your email address',
        password: 'Password',
        signIn: 'Sign in',
        stay: 'Stay signed in',
        title: 'Sign in or create an account',
        withLink: 'Prefer a link by email?',
        withPassword: 'Prefer to use a password?',
    },
    errors: {
        currentPassword: 'Enter your current password.',
        emailTooLong:
            'This email address is too long. Use one of up to {maximum} characters.',
        passwordsDiffer: 'The passwords don’t match.',
        required: '{field} is required.',
        tooLong: 'Use no more than {maximum} characters.',
        tooShort: 'Use at least {minimum} characters.',
    },
    needsScripts:
        'This page needs JavaScript for your account. Turn it on and try again.',
    newPassword: {
        ask: {
            button: 'Send the link',
            text: 'Enter your email address. We’ll send you a link to create a new password.',
            title: 'Forgot your password',
        },
        changed: 'Your password has been changed.',
        choose: {
            button: 'Save password',
            password: 'New password',
            repeated: 'Confirm new password',
            text: 'Choose a new password for your account.',
            title: 'Set a new password',
        },
        saved: {
            title: 'Password saved',
            toAccount: 'Go to your account',
        },
        sent: 'If there’s an account for this email address, we’ll send a link to reset your password. No email? Check your spam folder or contact us.',
        undone: {
            cancelled:
                'The change is cancelled and all devices are signed out. Now choose a new password.',
            confirmed:
                'Your email address is confirmed. Your old password no longer works. Choose a new password.',
            putBack:
                'Your old email address is back on your account and all devices are signed out. Now choose a new password.',
        },
    },
    sent: {
        back: 'Back to sign in',
        text: 'Click the link in the email to continue. No email? Check your spam folder or contact us.',
        title: 'Check your email',
    },
    sessionEnded:
        'You were signed out in the meantime. Sign in and pick up where you left off.',
    title: 'My account',
};
