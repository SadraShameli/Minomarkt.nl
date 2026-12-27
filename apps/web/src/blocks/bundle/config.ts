import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { ShopItemKind, shopItems } from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';

export const bundle: Block = {
    slug: 'bundle',
    fields: forPages('bundle', [
        {
            admin: { description: 'De kop boven de pakketten.' },
            label: 'Titel',
            name: 'title',
            type: 'text',
        },
        shopItems({
            description:
                'Deze pakketten staan op de pagina, in deze volgorde. Laat leeg om alle gepubliceerde pakketten te tonen.',
            kind: ShopItemKind.Package,
            label: 'Selecteer pakketten',
            name: 'packages',
        }),
        anchor(),
    ]),
    labels: { plural: 'Pakketten', singular: 'Pakketten' },
};
