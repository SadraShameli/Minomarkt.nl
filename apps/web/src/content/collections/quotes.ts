import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access';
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
        { label: 'Rol', localized: true, name: 'role', type: 'text' },
        { label: 'Tekst', localized: true, name: 'text', type: 'textarea' },
        photo(),
    ],
    labels: { plural: 'Uitgelichte quotes', singular: 'Uitgelichte quote' },
    orderable: true,
    slug: 'quotes',
    versions: VERSIONS_WITH_DRAFTS,
};
