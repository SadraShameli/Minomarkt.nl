import type { ArrayField, GroupField } from 'payload';

import { FACT_DRAWING_OPTIONS } from '~/views/parts/drawing-choices';

import { FieldView, linkTarget } from './link';

const wordLink: GroupField = {
    admin: { description: 'Waar het woord heen gaat. Leeg: geen link.' },
    custom: { view: FieldView.Link },
    fields: linkTarget(false),
    label: 'Link',
    name: 'link',
    type: 'group',
};

export function facts({
    hasLinks = false,
}: { readonly hasLinks?: boolean } = {}): ArrayField {
    return {
        admin: {
            description:
                'De rij met tekeningen onder de tekst. Sleep ze in de gewenste volgorde. Geen weetjes: de rij blijft weg.',
        },
        fields: [
            {
                admin: { description: 'Eén of twee woorden bij de tekening.' },
                label: 'Woord',
                localized: true,
                name: 'label',
                required: true,
                type: 'text',
            },
            {
                admin: {
                    description: 'Staat boven of naast het woord.',
                    isClearable: false,
                },
                enumName: 'fact_drawing',
                label: 'Tekening',
                name: 'drawing',
                options: FACT_DRAWING_OPTIONS,
                required: true,
                type: 'select',
            },
            {
                admin: {
                    description:
                        'Niet zichtbaar. Wordt voorgelezen aan mensen die de pagina niet kunnen zien. Leeg: het woord zelf wordt voorgelezen.',
                },
                label: 'Uitleg voor schermlezers',
                localized: true,
                name: 'description',
                type: 'text',
            },
            ...(hasLinks ? [wordLink] : []),
        ],
        label: 'Korte weetjes',
        labels: { plural: 'Weetjes', singular: 'Weetje' },
        maxRows: 4,
        name: 'facts',
        type: 'array',
    };
}
