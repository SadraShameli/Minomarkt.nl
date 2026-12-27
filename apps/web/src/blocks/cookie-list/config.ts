import type { Block } from 'payload';

export const cookieList: Block = {
    slug: 'cookie-list',
    fields: [
        {
            label: 'Anker',
            name: 'anchor',
            type: 'text',
        },
    ],
    labels: { plural: 'Cookielijst', singular: 'Cookielijst' },
};
