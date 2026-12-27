import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { oldRecord } from '~/content/fields/old-record';
import { photo } from '~/content/fields/photo';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

export const quotes: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', 'role', '_status'],
        description:
            'Gekozen zinnen van gasten voor op de site. De echte beoordelingen staan in het dashboard onder Beoordelingen.',
        useAsTitle: 'name',
    },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        { label: 'Rol', name: 'role', type: 'text' },
        { label: 'Tekst', name: 'text', type: 'textarea' },
        photo(),
        oldRecord(),
    ],
    labels: { plural: 'Uitgelichte quotes', singular: 'Uitgelichte quote' },
    orderable: true,
    slug: 'quotes',
    versions: VERSIONS_WITH_DRAFTS,
};
