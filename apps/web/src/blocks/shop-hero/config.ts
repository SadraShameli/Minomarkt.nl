import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { button } from '~/content/fields/button';
import { photo } from '~/content/fields/photo';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';

export const shopHero: Block = {
    slug: 'shop-hero',
    fields: [
        {
            admin: {
                description:
                    'Een klein regeltje bij de titel, op een gewone pagina.',
            },
            label: 'Regel boven de titel',
            localized: true,
            name: 'eyebrow',
            type: 'text',
        },
        {
            admin: { description: 'De grote kop bovenaan de pagina.' },
            label: 'Titel',
            localized: true,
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
            localized: true,
            name: 'text',
            type: 'textarea',
        },
        photo({
            description:
                'Staat naast de titel op Winkel en Over ons, lager op Welkom, en onder de tekst op een gewone pagina. Op Menu en Kennisbank staat hij niet.',
            required: true,
        }),
        shopItems({
            description:
                "Alleen voor de menupagina: de foto's van deze gerechten staan daar bovenaan, de eerste het grootst. Sleep ze in de gewenste volgorde. Kies je er minder dan drie, dan staan alleen die er.",
            kind: ShopItemKind.Dish,
            label: 'Gerechten in de opening',
            maximum: 3,
            name: 'dishes',
        }),
        {
            admin: {
                description:
                    'Staan onder de titel en de tekst, op Kennisbank onder de artikelen. Op Menu en Welkom staan ze niet.',
            },
            fields: [button()],
            label: 'Knoppen',
            labels: { plural: 'Knoppen', singular: 'Knop' },
            maxRows: 2,
            name: 'buttons',
            type: 'array',
        },
        anchor(),
    ],
    labels: { plural: 'Openingen', singular: 'Opening' },
};
