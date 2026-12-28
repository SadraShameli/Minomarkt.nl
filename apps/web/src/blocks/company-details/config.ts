import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';

export const companyDetails: Block = {
    slug: 'company-details',
    fields: [
        {
            admin: { description: 'De kop bij de contactgegevens.' },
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
        button({
            description:
                'Staat onder de contactgegevens. Leeg: er staat geen link.',
            label: 'Link',
        }),
        anchor(),
    ],
    labels: { plural: 'Bedrijfsgegevens', singular: 'Bedrijfsgegevens' },
};
