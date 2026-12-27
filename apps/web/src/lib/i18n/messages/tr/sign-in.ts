import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Daha hızlı ödeme için birden fazla adres kaydet.',
            title: 'Adresler',
        },
        points: {
            text: 'Her siparişte Mino Puan kazan ve indirim için kullan.',
            title: 'Mino Puan',
        },
        saved: {
            text: 'En sevdiğin yemekleri kaydet, sonra hemen bulup sipariş et.',
            title: 'Favoriler',
        },
        title: 'Hesabınla',
    },
    needsScripts:
        'Hesabın için bu sayfada JavaScript gerekli. Aç ve tekrar dene.',
};
