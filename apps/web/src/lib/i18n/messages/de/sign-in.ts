import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Speichere mehrere Adressen, um schneller zu bestellen.',
            title: 'Adressen',
        },
        points: {
            text:
                'Sammle mit jeder Bestellung Mino Punkte und löse sie gegen Rabatt ein.',
            title: 'Mino Punkte',
        },
        saved: {
            text:
                'Speichere deine Lieblingsgerichte, um sie später schnell wiederzufinden und zu bestellen.',
            title: 'Merkliste',
        },
        title: 'Mit einem Konto',
    },
    needsScripts:
        'Für dein Konto braucht diese Seite JavaScript. Schalte es ein und versuch es noch einmal.',
};
