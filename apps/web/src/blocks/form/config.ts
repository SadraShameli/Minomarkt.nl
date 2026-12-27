import { RequestForms } from '@minomarkt/shared/shapes/requests';
import { FormKind } from '@minomarkt/shared/values/requests';
import type { Block } from 'payload';

import { shopItem, ShopItemKind } from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';

const MOST_PORTIONS = 3;

export const form: Block = {
    slug: 'form',
    fields: forPages('form', [
        { label: 'Anker', name: 'anchor', type: 'text' },
        {
            admin: { description: 'De kop bij het formulier.' },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
            },
            label: 'Tekst',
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
        {
            fields: [
                {
                    admin: {
                        description:
                            'De kop van het deel met de drie gerechten, boven het formulier. Leeg: er staat geen kop.',
                    },
                    label: 'Titel',
                    name: 'amountsTitle',
                    type: 'text',
                },
                {
                    admin: {
                        description:
                            'Staan naast elkaar onder de kop. Geen gerechten: het hele deel blijft weg.',
                    },
                    fields: [
                        {
                            admin: {
                                description:
                                    "Staat onder de foto, bijvoorbeeld Pizza's.",
                            },
                            label: 'Naam',
                            name: 'name',
                            required: true,
                            type: 'text',
                        },
                        {
                            admin: {
                                description:
                                    'Hoeveel je per persoon nodig hebt. Staat onder de naam. Leeg: er staat geen advies.',
                                rows: 3,
                            },
                            label: 'Advies',
                            name: 'advice',
                            type: 'textarea',
                        },
                        shopItem({
                            description:
                                'De foto van dit gerecht staat erboven. Haal je het gerecht uit de shop, dan blijft dit onderdeel weg.',
                            kind: ShopItemKind.Dish,
                            label: 'Foto van gerecht',
                            name: 'dish',
                            required: true,
                        }),
                    ],
                    label: 'Gerechten met advies',
                    labels: { plural: 'Gerechten', singular: 'Gerecht' },
                    maxRows: MOST_PORTIONS,
                    name: 'portions',
                    type: 'array',
                },
                {
                    admin: {
                        description:
                            'De link onder de gerechten. De tekst van de link is de titel van het artikel. Leeg: er staat geen link.',
                    },
                    label: 'Artikel uit de kennisbank',
                    name: 'amountsArticle',
                    relationTo: 'articles',
                    type: 'relationship',
                },
            ],
            label: 'Hoeveel eten',
            type: 'collapsible',
        },
    ]),
    labels: { plural: 'Formulieren', singular: 'Formulier' },
};
