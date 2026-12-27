import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const knowledgeBase: Block = {
    slug: 'knowledge-base',
    fields: forPages('knowledge-base', [
        {
            admin: {
                description:
                    'De kop boven de artikelen. Leeg: er staat geen kop.',
            },
            defaultValue: 'Alle artikelen',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        anchor(),
    ]),
    labels: { plural: 'Alle artikelen', singular: 'Alle artikelen' },
};
