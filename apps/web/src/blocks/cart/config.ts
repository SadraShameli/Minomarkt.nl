import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const cart: Block = {
    slug: 'cart',
    fields: forPages('cart', [
        {
            admin: {
                description:
                    'De kop boven het winkelmandje. Leeg: Winkelmandje.',
            },
            defaultValue: 'Winkelmandje',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 2,
            },
            label: 'Introtekst',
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
    ]),
    labels: { plural: 'Winkelmandje', singular: 'Winkelmandje' },
};
