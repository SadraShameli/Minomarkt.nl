import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { facts } from '~/content/fields/facts';
import { photo } from '~/content/fields/photo';
import { richText } from '~/content/fields/rich-text';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';

export const splitContent: Block = {
    slug: 'split-content',
    fields: [
        {
            admin: {
                description:
                    'De kop van dit deel van de pagina. Leeg: er staat geen kop.',
            },
            label: 'Titel',
            localized: true,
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
        facts(),
        shopItems({
            description:
                "Alleen voor de menupagina: de foto's van deze gerechten staan daar naast de tekst. Kies je er minder dan twee, dan staan alleen die er.",
            kind: ShopItemKind.Dish,
            label: "Gerechten op de foto's",
            maximum: 2,
            name: 'dishes',
        }),
        anchor(),
    ],
    labels: { plural: 'Teksten met foto', singular: 'Tekst met foto' },
};
