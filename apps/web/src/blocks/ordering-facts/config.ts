import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';

export const orderingFacts: Block = {
    slug: 'ordering-facts',
    fields: [
        {
            admin: {
                description:
                    'De kop boven de praktische informatie. Het adres, de tijden, de betaalmethoden en de rest komen uit het dashboard, onder Instellingen.',
            },
            defaultValue: 'Praktische informatie',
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
