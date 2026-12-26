import type { Block } from 'payload';

import { forPages } from '~/content/page-fields';

export const cookieList: Block = {
    slug: 'cookie-list',
    fields: forPages('cookie-list', [
        {
            label: 'Anker',
            name: 'anchor',
            type: 'text',
        },
    ]),
    labels: { plural: 'Cookielijst', singular: 'Cookielijst' },
};
