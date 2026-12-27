import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';
import { FACT_DRAWING_OPTIONS } from '~/views/parts/drawing-choices';

export const splitContent: Block = {
    slug: 'split-content',
    fields: forPages('split-content', [
        {
            admin: {
                description:
                    'De kop van dit deel van de pagina. Leeg: er staat geen kop.',
            },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        richText({
            description: 'Staat onder de titel. Leeg: er staat geen tekst.',
            label: 'Tekst',
            name: 'text',
        }),
        button({
            description: 'Staat onder de tekst. Leeg: er staat geen knop.',
        }),
        photo({ description: 'Staat bij de tekst. Leeg: geen foto.' }),
        {
            admin: {
                description:
                    'De rij met tekeningen onder de tekst. Sleep ze in de gewenste volgorde. Geen weetjes: de rij blijft weg.',
            },
            fields: [
                {
                    admin: {
                        description: 'Eén of twee woorden bij de tekening.',
                    },
                    label: 'Woord',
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
                    name: 'description',
                    type: 'text',
                },
            ],
            label: 'Korte weetjes',
            labels: { plural: 'Weetjes', singular: 'Weetje' },
            maxRows: 4,
            name: 'facts',
            type: 'array',
        },
        shopItems({
            description:
                "De foto's van deze gerechten staan op de menupagina naast de tekst. Kies je er minder dan twee, dan staan alleen die er.",
            kind: ShopItemKind.Dish,
            label: "Gerechten op de foto's",
            maximum: 2,
            name: 'dishes',
        }),
        anchor(),
    ]),
    labels: { plural: 'Teksten met foto', singular: 'Tekst met foto' },
};
