import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { nameAddress } from '~/content/fields/address';
import { oldRecord } from '~/content/fields/old-record';
import {
    followMove,
    MovedCollection,
    rememberLastAddress,
} from '~/content/hooks/moved-addresses';

export const topics: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', 'address'],
        useAsTitle: 'name',
    },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        nameAddress('name'),
        oldRecord(),
    ],
    hooks: {
        afterChange: [followMove(MovedCollection.Topics)],
        beforeChange: [rememberLastAddress(MovedCollection.Topics)],
    },
    labels: { plural: 'Onderwerpen', singular: 'Onderwerp' },
    orderable: true,
    slug: 'topics',
};
