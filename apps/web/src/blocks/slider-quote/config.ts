import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { forPages } from '~/content/page-fields';

export const sliderQuote: Block = {
    slug: 'slider-quote',
    fields: forPages('slider-quote', [
        {
            admin: { description: 'De kop boven de beoordelingen.' },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        button({
            description:
                'Staat onder de beoordelingen. Leeg: er staat geen link.',
            label: 'Link',
        }),
        {
            admin: {
                description:
                    'Staan op de pagina, in deze volgorde. Leeg: alle beoordelingen.',
            },
            filterOptions: { _status: { equals: 'published' } },
            hasMany: true,
            label: 'Beoordelingen',
            name: 'quotes',
            relationTo: 'quotes',
            type: 'relationship',
        },
        anchor(),
    ]),
    labels: { plural: 'Beoordelingen', singular: 'Beoordelingen' },
};
