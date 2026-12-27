import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { photo } from '~/content/fields/photo';
import { forPages } from '~/content/page-fields';

export const heroHeaderCompact: Block = {
    slug: 'hero-header-compact',
    fields: forPages('hero-header-compact', [
        {
            admin: { description: 'De grote kop bovenaan de pagina.' },
            label: 'Titel',
            name: 'title',
            required: true,
            type: 'text',
        },
        photo({
            description:
                'Staat niet op de pagina zelf. Het is het plaatje van deze pagina in de zoekfunctie van de site en bij het delen op social media.',
            required: true,
        }),
        anchor(),
    ]),
    labels: { plural: 'Korte openingen', singular: 'Korte opening' },
};
