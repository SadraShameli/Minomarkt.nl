import type { Block } from 'payload';

import { forPages } from '~/content/page-fields';

export const checkout: Block = {
    slug: 'checkout',
    fields: forPages('checkout', [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: {
                description: 'De kop boven het afrekenen. Leeg: Afrekenen.',
            },
            defaultValue: 'Afrekenen',
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 2,
            },
            label: 'Intro tekst',
            name: 'text',
            type: 'textarea',
        },
    ]),
    labels: { plural: 'Afrekenen', singular: 'Afrekenen' },
};
