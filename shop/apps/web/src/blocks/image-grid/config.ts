import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { link } from '~/content/fields/link';
import { photo } from '~/content/fields/photo';
import { forPages } from '~/content/page-fields';

const PHOTOS = 3;

export const imageGrid: Block = {
    slug: 'image-grid',
    fields: forPages('image-grid', [
        {
            admin: { description: "De kop boven de foto's." },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            },
            label: 'Tekst',
            name: 'text',
            type: 'textarea',
        },
        {
            admin: { description: "Drie foto's, elk met een link." },
            fields: [
                photo({ description: 'De foto zelf.', required: true }),
                link({
                    description:
                        'Waar je heen gaat als je op de link klikt.',
                    required: true,
                }),
            ],
            label: "Foto's met een link",
            labels: { plural: "Foto's", singular: 'Foto' },
            maxRows: PHOTOS,
            minRows: PHOTOS,
            name: 'items',
            required: true,
            type: 'array',
        },
        anchor(),
    ]),
    labels: { plural: "Foto's met een link", singular: "Foto's met een link" },
};
