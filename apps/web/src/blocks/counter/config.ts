import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const counter: Block = {
    slug: 'counter',
    fields: forPages('counter', [
        {
            admin: {
                description:
                    'De cijfers in dit deel van de pagina, in deze volgorde.',
            },
            fields: [
                {
                    admin: { description: 'Bijvoorbeeld een plusteken.' },
                    label: 'Voor het cijfer',
                    name: 'prefix',
                    type: 'text',
                },
                {
                    admin: {
                        description:
                            'Gebruik een punt voor een halve, bijvoorbeeld 4.8. Op de pagina staat dan 4,8.',
                        step: 0.1,
                    },
                    label: 'Cijfer',
                    name: 'number',
                    required: true,
                    type: 'number',
                },
                {
                    admin: { description: 'Bijvoorbeeld: jaar.' },
                    label: 'Na het cijfer',
                    name: 'suffix',
                    type: 'text',
                },
                {
                    admin: { description: 'Staat achter het cijfer.' },
                    label: 'Tekst',
                    name: 'text',
                    type: 'text',
                },
            ],
            label: 'Cijfers',
            labels: { plural: 'Cijfers', singular: 'Cijfer' },
            minRows: 1,
            name: 'items',
            required: true,
            type: 'array',
        },
        anchor(),
    ]),
    labels: { plural: 'Cijfers', singular: 'Cijfers' },
};
