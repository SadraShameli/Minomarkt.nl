import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { quotes } from '~/content/fields/quotes';

export const sliderQuote: Block = {
    slug: 'slider-quote',
    fields: [
        {
            admin: { description: 'De kop boven de beoordelingen.' },
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        button({
            description:
                'Staat onder de beoordelingen. Leeg: er staat geen link.',
            label: 'Link',
        }),
        quotes(),
        anchor(),
    ],
    labels: { plural: 'Uitgelichte quotes', singular: 'Uitgelichte quotes' },
};
