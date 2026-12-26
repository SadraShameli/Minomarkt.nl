import type { Block, Condition } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { shopItems, ShopItemKind } from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';

const showsText: Condition = (_data, siblingData) =>
    siblingData.showsText !== false;

export const productOverview: Block = {
    slug: 'product-overview',
    fields: forPages('product-overview', [
        {
            admin: {
                description:
                    'Uit: het deel met de titel en de tekst blijft weg.',
            },
            defaultValue: true,
            label: 'Titel en tekst tonen',
            name: 'showsText',
            type: 'checkbox',
        },
        {
            admin: {
                condition: showsText,
                description:
                    'De kop van de tekst onder de lijst met gerechten.',
            },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        {
            admin: {
                condition: showsText,
                description: 'Staat onder die kop, lager op de pagina.',
                rows: 6,
            },
            label: 'Tekst',
            name: 'text',
            type: 'textarea',
        },
        shopItems({
            description:
                'Gerechten uit deze categorieën staan vooraan in de lijst, in deze volgorde.',
            kind: ShopItemKind.Category,
            label: 'Volgorde van de categorieën',
            name: 'firstCategories',
        }),
        anchor(),
    ]),
    labels: { plural: 'Bestelpagina', singular: 'Bestelpagina' },
};
