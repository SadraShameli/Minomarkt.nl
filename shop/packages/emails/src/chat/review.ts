import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toReviews } from './alert.ts';
import { Sign } from './texts.ts';

export const reviewNew = defineAlert(AlertKind.ReviewNew, {
    isPersonal: true,
    isSilent: true,
    label: 'Nieuwe beoordeling',
    tell: ({ dish, name, realBuyer, stars, text }) => ({
        links: [toReviews()],
        paragraphs: [
            `${stars} van 5 sterren van ${name || 'een bezoeker'}, ${
                realBuyer ? 'een echte koper' : 'niet als koper herkend'
            }.`,
            ...(text === '' ? [] : [text]),
            'Keur de beoordeling goed of af.',
        ],
        sign: Sign.Review,
        title: `Nieuwe beoordeling: ${dish.name}`,
    }),
});
