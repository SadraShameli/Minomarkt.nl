import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { usualText } from '~/content/utilities/usual-text';

export const orderingFacts: Block = {
    slug: 'ordering-facts',
    fields: [
        {
            admin: {
                description:
                    'De kop boven de praktische informatie. Het adres, de tijden, de betaalmethoden en de rest komen uit het dashboard, onder Instellingen.',
            },
            defaultValue: usualText(({ pages }) => pages.usual.facts),
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        anchor(),
    ],
    labels: {
        plural: 'Praktische informatie',
        singular: 'Praktische informatie',
    },
};
