import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { usualText } from '~/content/utilities/usual-text';

export const knowledgeBase: Block = {
    slug: 'knowledge-base',
    fields: [
        {
            admin: {
                description:
                    'De kop boven de artikelen. Leeg: er staat geen kop.',
            },
            defaultValue: usualText(({ pages }) => pages.usual.allArticles),
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        anchor(),
    ],
    labels: { plural: 'Alle artikelen', singular: 'Alle artikelen' },
};
