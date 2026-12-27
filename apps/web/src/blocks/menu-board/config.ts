import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';

export const menuBoard: Block = {
    slug: 'menu-board',
    fields: [anchor()],
    labels: { plural: 'Menuborden', singular: 'Menubord' },
};
