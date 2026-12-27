import type { Block } from 'payload';

import { usualText } from '~/content/utilities/usual-text';

export const checkout: Block = {
    slug: 'checkout',
    fields: [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: {
                description: 'De kop boven het afrekenen. Leeg: Afrekenen.',
            },
            defaultValue: usualText(({ checkout: words }) => words.title),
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
    ],
    labels: { plural: 'Afrekenen', singular: 'Afrekenen' },
};
