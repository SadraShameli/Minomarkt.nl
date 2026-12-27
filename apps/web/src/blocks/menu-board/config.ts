import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import { forPages } from '~/content/page-fields';

export const menuBoard: Block = {
    slug: 'menu-board',
    fields: forPages('menu-board', [anchor()]),
    labels: { plural: 'Menuborden', singular: 'Menubord' },
};
