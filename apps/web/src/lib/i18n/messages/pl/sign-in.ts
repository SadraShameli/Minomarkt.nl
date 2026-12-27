import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Zapisz kilka adresów, aby szybciej zamawiać.',
            title: 'Adresy',
        },
        points: {
            text:
                'Zbieraj punkty Mino przy każdym zamówieniu i wymieniaj je na rabat.',
            title: 'Punkty Mino',
        },
        saved: {
            text:
                'Zapisz ulubione dania, aby później szybko je znaleźć i zamówić.',
            title: 'Ulubione',
        },
        title: 'Z kontem',
    },
    needsScripts:
        'Do obsługi konta ta strona potrzebuje JavaScriptu. Włącz go i spróbuj ponownie.',
};
