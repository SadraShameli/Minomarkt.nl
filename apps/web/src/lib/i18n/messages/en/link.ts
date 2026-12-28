import type { Translated } from '@minomarkt/shared/translated';

import type { link as source } from '~/lib/i18n/messages/nl/link';

export const link: Translated<typeof source> = {
    dead: {
        addressChange:
            'This link doesn’t work. Enter your new email address again.',
        addressChangeUsed:
            'This link has already been used. You’ll find your email address in your details.',
        addressUndo: 'This link doesn’t work. Is something wrong? Contact us.',
        contact: 'Contact us',
        details: 'Go to your details',
        myAccount: 'My account',
        newPassword: 'Request a new password',
        other: 'This link is invalid or has already been used. Request a new one.',
        signInExpired: 'This sign-in link has expired. Request a new one.',
        signInUnknown:
            'This sign-in link is invalid or has already been used. Request a new one.',
        signInUsed:
            'This sign-in link has already been used. Request a new one.',
        title: 'This link doesn’t work',
    },
    done: {
        addressChanged: 'Your email address has been changed.',
        byHand: 'All devices are signed out, but we couldn’t restore your old email address. Please contact us.',
        copy: 'Your request is confirmed. We’ll email you when your copy is ready.',
        erase: 'Your request is confirmed. We’ll delete your account and email you when it’s done.',
        eraseLater:
            'Your request is confirmed. You still have an open order. We’ll delete your account as soon as it’s finished.',
    },
    kinds: {
        addressChange: {
            button: 'Confirm',
            text: 'This will be the new email address of your account:',
            title: 'Confirm email address',
        },
        addressUndo: {
            button: 'This wasn’t me',
            text: 'We’ll restore your old email address and sign out all devices. Then you choose a new password.',
            title: 'Was it someone else?',
        },
        claim: {
            button: 'Confirm',
            text: 'We’ll add your earlier orders to your account once you confirm this address:',
            title: 'Confirm email address',
        },
        copy: {
            button: 'Request copy',
            text: 'You’re requesting a copy of the data in your account.',
            title: 'Copy of your data',
        },
        erase: {
            button: 'Delete account',
            text: 'We’ll delete your account. This can’t be undone. We keep a record of the dishes and amounts on each order for 7 years for tax purposes, without your name and contact details.',
            title: 'Delete account',
        },
        newAccount: {
            button: 'Create account',
            text: 'You’re creating an account for',
            title: 'Create account',
        },
        signIn: {
            button: 'Sign in',
            text: 'You’re signing in as',
            title: 'Sign in',
        },
    },
    privacy:
        'Read our <link>privacy policy</link> to find out how we use your data.',
    signInFirst: {
        text: 'You can only confirm your new email address while you’re signed in to the account you requested it for. Open this link on the device where you’re already signed in. Or sign in here with the email address you’ve used until now, then click the link in the email again. Didn’t request this? Then you don’t have to do anything: nothing will change.',
        title: 'Sign in first',
    },
    signingIn: 'Signing you in',
    signingInAs: 'Signing you in as <strong>{email}</strong>',
    toAccount: 'Go to your account',
};
