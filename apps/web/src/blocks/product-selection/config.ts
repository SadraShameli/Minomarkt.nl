import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';

const MOST_DISHES = 12;

export const productSelection: Block = {
    slug: 'product-selection',
    fields: [
        {
            admin: { description: 'De kop boven de gerechten.' },
            label: 'Titel',
            localized: true,
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de kop. Leeg: er staat geen tekst.',
                rows: 3,
            },
            label: 'Tekst',
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        shopItems({
            description:
                'Kies gerechten en sleep ze in de gewenste volgorde. Alleen zichtbare gerechten die je nu kunt bestellen staan op de pagina.',
            kind: ShopItemKind.Dish,
            label: 'Gerechten',
            maximum: MOST_DISHES,
            minimum: 1,
            name: 'dishes',
            required: true,
        }),
        button({
            description: 'Staat bij de gerechten. Leeg: er staat geen link.',
            label: 'Link',
        }),
        anchor(),
    ],
    labels: { plural: 'Gekozen gerechten', singular: 'Gekozen gerechten' },
};
