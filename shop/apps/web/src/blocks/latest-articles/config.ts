import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { forPages } from '~/content/page-fields';

export const latestArticles: Block = {
    slug: 'latest-articles',
    fields: forPages('latest-articles', [
        {
            admin: { description: 'De kop boven de artikelen.' },
            defaultValue: 'Uit de kennisbank',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 3,
            },
            label: 'Tekst',
            name: 'text',
            type: 'textarea',
        },
        button({
            description: 'Staat bij de artikelen. Leeg: er staat geen link.',
            label: 'Link',
        }),
        {
            admin: { description: 'Zoveel nieuwste artikelen staan er.' },
            defaultValue: 3,
            label: 'Aantal artikelen',
            max: 12,
            min: 1,
            name: 'count',
            required: true,
            type: 'number',
        },
        anchor(),
    ]),
    labels: { plural: 'Nieuwste artikelen', singular: 'Nieuwste artikelen' },
};
