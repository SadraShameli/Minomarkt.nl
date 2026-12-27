import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Save several addresses to check out faster.',
            title: 'Addresses',
        },
        points: {
            text:
                'Earn Mino Points with every order and swap them for a discount.',
            title: 'Mino Points',
        },
        saved: {
            text:
                'Save your favourite dishes to find and order them quickly later.',
            title: 'Favourites',
        },
        title: 'With an account',
    },
    needsScripts:
        'This page needs JavaScript for your account. Turn it on and try again.',
};
