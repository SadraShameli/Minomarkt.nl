import { RequestForms } from '@minomarkt/shared/shapes/requests';
import { FormKind } from '@minomarkt/shared/values/requests';
import type { Block } from 'payload';

export const form: Block = {
    slug: 'form',
    fields: [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: { description: 'De kop bij het formulier.' },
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
                description: 'Welk formulier hier staat.',
                isClearable: false,
            },
            label: 'Formulier',
            name: 'form',
            options: Object.values(FormKind).map((kind) => ({
                label: RequestForms[kind].title,
                value: kind,
            })),
            required: true,
            type: 'select',
        },
    ],
    labels: { plural: 'Formulieren', singular: 'Formulier' },
};
