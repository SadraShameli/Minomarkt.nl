import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { ONLY_PHOTOS } from '~/content/utilities/photo-kinds';

export const photoGallery: Block = {
    slug: 'photo-gallery',
    fields: [
        {
            admin: {
                description: "De kop boven de foto's. Leeg: er staat geen kop.",
            },
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    "Twee tot zes foto's, in deze volgorde. Schermlezers lezen de alternatieve tekst van de foto voor, en zonder die tekst de kop.",
            },
            filterOptions: ONLY_PHOTOS,
            hasMany: true,
            label: "Foto's",
            maxRows: 6,
            minRows: 2,
            name: 'photos',
            relationTo: 'media',
            required: true,
            type: 'upload',
        },
        anchor(),
    ],
    labels: { plural: 'Fotogalerijen', singular: 'Fotogalerij' },
};
