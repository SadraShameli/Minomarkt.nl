import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { usualText } from '~/content/utilities/usual-text';

export const cart: Block = {
    slug: 'cart',
    fields: [
        {
            admin: {
                description:
                    'De kop boven het winkelmandje. Leeg: Winkelmandje.',
            },
            defaultValue: usualText(({ usual }) => usual.cart),
            label: 'Titel',
            localized: true,
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 2,
            },
            label: 'Introtekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    'Toont de rij "Lekker erbij" onder een gevuld winkelmandje.',
            },
            defaultValue: true,
            label: '"Lekker erbij" tonen',
            name: 'showsExtras',
            type: 'checkbox',
        },
        anchor(),
    ],
    labels: { plural: 'Winkelmandje', singular: 'Winkelmandje' },
};
