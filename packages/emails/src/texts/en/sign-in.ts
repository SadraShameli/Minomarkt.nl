import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'Sign in',
    expiry: 'This link expires in {period} and works once.',
    newButton: 'Create account',
    newSmallPrint:
        '{expiry} By creating an account you agree to our <link>privacy policy</link>. {notAsked}',
    newText:
        'Welcome! Click the button below to create your account. You’ll be signed in right away.',
    newTitle: 'Create your account',
    text: 'Click the button below to sign in to your account at {shop}.',
    textAfterOrder:
        'Welcome! We’ve created an account for you. Click the button below to sign in.',
    title: 'Your sign-in link',
};
