import type { Block, TextareaField } from 'payload';

import { button } from '~/content/fields/button';
import { link } from '~/content/fields/link';
import { part } from '~/content/fields/part';
import { questionsPart } from '~/content/fields/questions-part';
import { quotes } from '~/content/fields/quotes';
import { richText } from '~/content/fields/rich-text';
import { shopItem, ShopItemKind } from '~/content/fields/shop-items';
import { PageAnchor } from '~/content/utilities/page-anchors';
import { PART_DRAWING_OPTIONS } from '~/views/parts/drawing-choices';

const MOST_OCCASIONS = 3;
const MOST_PORTIONS = 3;

function step(name: string, label: string, description: string): TextareaField {
    return {
        admin: { description, rows: 2 },
        label,
        localized: true,
        name,
        type: 'textarea',
    };
}

export const catering: Block = {
    slug: 'catering',
    fields: [
        {
            admin: { description: 'De grote kop bovenaan de pagina.' },
            label: 'Kop',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: { description: 'Staat onder de kop.', rows: 3 },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        {
            admin: {
                description:
                    'De knop van het kleine formulier bovenaan, en de knop onderin beeld. Leeg: de kop van het aanvraagformulier.',
            },
            label: 'Tekst op de aanvraagknop',
            localized: true,
            name: 'startText',
            type: 'text',
        },
        button({
            description:
                'Staat onder de tekst, bijvoorbeeld om te bellen. Leeg: er staat geen knop.',
            label: 'Andere knop',
        }),
        part({ label: 'Waarvoor je kunt bestellen', name: 'occasions' }, [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
            {
                admin: { description: 'Staan onder de kop, in deze volgorde.' },
                fields: [
                    {
                        admin: { description: 'Leeg: alleen de tekst.' },
                        enumName: 'part_drawing',
                        label: 'Tekening',
                        name: 'drawing',
                        options: PART_DRAWING_OPTIONS,
                        type: 'select',
                    },
                    {
                        admin: { description: 'Bijvoorbeeld: Verjaardag.' },
                        label: 'Kop',
                        localized: true,
                        name: 'title',
                        required: true,
                        type: 'text',
                    },
                    richText({ label: 'Tekst', name: 'text', required: true }),
                    link({
                        description:
                            'Staat onder de tekst. Leeg: er staat geen link.',
                        name: 'button',
                    }),
                ],
                label: 'Onderdelen',
                labels: { plural: 'Onderdelen', singular: 'Onderdeel' },
                maxRows: MOST_OCCASIONS,
                name: 'parts',
                type: 'array',
            },
        ]),
        part({ label: 'Hoeveel eten', name: 'amounts' }, [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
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
                        localized: true,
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
                        localized: true,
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
                name: 'article',
                relationTo: 'articles',
                type: 'relationship',
            },
        ]),
        part(
            {
                description: `Een link naar #${PageAnchor.CateringForm} springt hierheen.`,
                label: 'Aanvraagformulier',
                name: 'request',
            },
            [
                { label: 'Kop', localized: true, name: 'title', type: 'text' },
                {
                    admin: { description: 'Staat onder de kop.', rows: 2 },
                    label: 'Tekst onder de kop',
                    localized: true,
                    name: 'text',
                    type: 'textarea',
                },
                step(
                    'first',
                    'Stap 1',
                    'Wat de klant doet. Bijvoorbeeld: je vertelt ons wat je wilt eten.',
                ),
                step(
                    'second',
                    'Stap 2',
                    'Wat jij daarna doet. Stap 3, het afhalen met het adres, maakt de site zelf.',
                ),
            ],
        ),
        questionsPart(),
        part({ label: 'Beoordelingen', name: 'reviews' }, [
            { label: 'Kop', localized: true, name: 'title', type: 'text' },
            quotes(),
            link({
                description:
                    'Staat onder de beoordelingen. Leeg: er staat geen link.',
                name: 'button',
            }),
        ]),
    ],
    labels: { plural: 'Cateringpagina', singular: 'Cateringpagina' },
};
