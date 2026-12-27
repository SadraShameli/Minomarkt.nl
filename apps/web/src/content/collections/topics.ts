import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access';
import { nameAddress } from '~/content/fields/address';

export const topics: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', 'address'],
        useAsTitle: 'name',
    },
    fields: [
        {
            label: 'Naam',
            localized: true,
            name: 'name',
            required: true,
            type: 'text',
        },
        nameAddress('name'),
    ],
    labels: { plural: 'Onderwerpen', singular: 'Onderwerp' },
    orderable: true,
    slug: 'topics',
};
