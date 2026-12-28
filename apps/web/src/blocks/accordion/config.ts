import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { questionChoice } from '~/content/fields/question-choice';

export const accordion: Block = {
    slug: 'accordion',
    fields: [
        {
            admin: {
                description: 'De kop boven de vragen. Leeg: er staat geen kop.',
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
        button({
            description: 'Staat bij de vragen. Leeg: er staat geen link.',
            label: 'Link',
        }),
        ...questionChoice(),
        anchor(),
    ],
    labels: {
        plural: 'Vragen en antwoorden',
        singular: 'Vragen en antwoorden',
    },
};
