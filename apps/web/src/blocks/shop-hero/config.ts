import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';

export const shopHero: Block = {
    slug: 'shop-hero',
    fields: forPages('shop-hero', [
        {
            admin: {
                description:
                    'Een klein regeltje bij de titel, op een gewone pagina.',
            },
            label: 'Regel boven de titel',
            name: 'eyebrow',
            type: 'text',
        },
        {
            admin: { description: 'De grote kop bovenaan de pagina.' },
            label: 'Titel',
            name: 'title',
            required: true,
            type: 'text',
        },
        {
            admin: {
                description: 'Staat onder de titel. Leeg: er staat geen tekst.',
                rows: 3,
            },
            label: 'Tekst',
            name: 'text',
            type: 'textarea',
        },
        photo({
            description:
                'Staat naast de titel op Winkel en Over ons, en onder de tekst op een gewone pagina.',
            required: true,
        }),
        shopItems({
            description:
                "De foto's van deze gerechten staan bovenaan de menupagina, de eerste het grootst. Sleep ze in de gewenste volgorde. Kies je er minder dan drie, dan staan alleen die er.",
            kind: ShopItemKind.Dish,
            label: 'Gerechten in de opening',
            maximum: 3,
            name: 'dishes',
        }),
        {
            admin: { description: 'Staan onder de titel en de tekst.' },
            fields: [button()],
            label: 'Knoppen',
            labels: { plural: 'Knoppen', singular: 'Knop' },
            maxRows: 2,
            name: 'buttons',
            type: 'array',
        },
        anchor(),
    ]),
    labels: { plural: 'Openingen', singular: 'Opening' },
};
