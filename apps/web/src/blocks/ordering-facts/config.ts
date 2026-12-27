import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const orderingFacts: Block = {
    slug: 'ordering-facts',
    fields: forPages('ordering-facts', [
        {
            admin: {
                description:
                    'De kop boven de praktische informatie. Het adres, de tijden, de betaalmethoden en de rest komen uit het dashboard, onder Instellingen.',
            },
            defaultValue: 'Praktische informatie',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        anchor(),
    ]),
    labels: {
        plural: 'Praktische informatie',
        singular: 'Praktische informatie',
    },
};
