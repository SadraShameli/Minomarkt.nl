import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Збережіть кілька адрес, щоб швидше оформлювати замовлення.',
            title: 'Адреси',
        },
        points: {
            text:
                'Збирайте бали Mino з кожним замовленням і обмінюйте їх на знижку.',
            title: 'Бали Mino',
        },
        saved: {
            text:
                'Зберігайте улюблені страви, щоб потім швидко знайти й замовити їх.',
            title: 'Улюблене',
        },
        title: 'З кабінетом',
    },
    needsScripts:
        'Для кабінету цій сторінці потрібен JavaScript. Увімкніть його та спробуйте ще раз.',
};
