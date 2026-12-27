import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import { forPages } from '~/content/page-fields';
import { PART_DRAWING_OPTIONS } from '~/views/parts/drawing-choices';

export const splitIcon: Block = {
    slug: 'split-icon',
    fields: forPages('split-icon', [
        {
            admin: { description: 'De kop boven deze onderdelen.' },
            label: 'Titel',
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: {
                description: 'Staan onder de kop, in deze volgorde.',
            },
            fields: [
                {
                    admin: {
                        description:
                            'De tekening bij dit onderdeel. Leeg: alleen de tekst.',
                    },
                    enumName: 'part_drawing',
                    label: 'Tekening',
                    name: 'drawing',
                    options: PART_DRAWING_OPTIONS,
                    type: 'select',
                },
                {
                    admin: { description: 'De naam van dit onderdeel.' },
                    label: 'Titel',
                    name: 'title',
                    required: true,
                    type: 'text',
                },
                richText({
                    description: 'Staat onder de naam.',
                    label: 'Tekst',
                    name: 'text',
                    required: true,
                }),
                photo({
                    description:
                        'De grote foto van deze afdeling op de winkelpagina. Leeg: geen foto, dan staat de tekening van de afdeling er.',
                }),
                button({
                    description:
                        'Staat onder de tekst. Leeg: er staat geen link.',
                    label: 'Link',
                }),
            ],
            label: 'Onderdelen',
            labels: { plural: 'Onderdelen', singular: 'Onderdeel' },
            maxRows: 3,
            minRows: 1,
            name: 'parts',
            required: true,
            type: 'array',
        },
        anchor(),
    ]),
    labels: {
        plural: 'Onderdelen met tekening',
        singular: 'Onderdelen met tekening',
    },
};
