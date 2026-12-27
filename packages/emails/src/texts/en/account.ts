import type { account as source } from '@minomarkt/emails/texts/nl/account';
import type { Translated } from '@minomarkt/shared/translated';

export const account: Translated<typeof source> = {
    changeConfirm: {
        expiry: 'This link expires in {period} and works once.',
        text: 'Click the button below to use this email address for your account at {shop}. Until then your old address stays in use.',
        title: 'Confirm your new email address',
    },
    changed: {
        help: 'Wasn’t this you? Then contact us on <phone></phone> or at <email></email>.',
        text: 'The email address of your account has been changed.',
        title: 'Your email address has been changed',
    },
    changeNotice: {
        button: 'This wasn’t me',
        expiry: 'This button puts back your old email address, even if it has already been changed. The button works for {period} and only once.',
        text: 'Someone asked to change the email address of your account at {shop} to {email}. Was this you? Then you don’t have to do anything.',
        title: 'Your email address is being changed',
    },
    confirm: {
        button: 'Confirm email address',
        ignore: 'You can ignore this email.',
        subject: 'Confirm your email address for {shop}',
        text: 'Once you confirm that {email} is your email address, we’ll add your earlier orders to your account.',
        title: 'Confirm your email address',
    },
    created: {
        button: 'Set your password',
        link: 'View my account',
        subject: 'Your account at {shop} has been created!',
        text: 'Thanks for creating an account at {shop}.',
        title: 'Welcome to {shop}',
    },
    linkExpiry: 'This link works for {period} and only once.',
    passwordChanged: {
        help: 'Wasn’t this you? Then contact us right away.',
        text: 'The password of your account at {shop} has been changed.',
        title: 'Your password has been changed',
    },
    passwordReset: {
        button: 'Set a new password',
        subject: 'Reset your password for {shop}',
        text: 'Someone asked for a new password for your account at {shop}.',
        title: 'Reset your password',
    },
};
