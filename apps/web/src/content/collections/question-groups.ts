import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { oldRecord } from '~/content/fields/old-record';

export const questionGroups: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: { defaultColumns: ['name'], useAsTitle: 'name' },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        oldRecord(),
    ],
    labels: { plural: 'Groepen vragen', singular: 'Groep vragen' },
    orderable: true,
    slug: 'question-groups',
};
