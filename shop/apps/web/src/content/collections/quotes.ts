import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { oldRecord } from '~/content/fields/old-record';
import { photo } from '~/content/fields/photo';
import { VERSIONS_WITH_DRAFTS } from '~/content/versions';

export const quotes: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', 'role', '_status'],
        useAsTitle: 'name',
    },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        { label: 'Rol', name: 'role', type: 'text' },
        { label: 'Tekst', name: 'text', type: 'textarea' },
        photo(),
        oldRecord(),
    ],
    labels: { plural: 'Beoordelingen', singular: 'Beoordeling' },
    orderable: true,
    slug: 'quotes',
    versions: VERSIONS_WITH_DRAFTS,
};
