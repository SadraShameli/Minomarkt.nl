import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { oldRecord } from '~/content/fields/old-record';
import { richText } from '~/content/fields/rich-text';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

export const questions: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['question', 'group', '_status'],
        useAsTitle: 'question',
    },
    fields: [
        { label: 'Vraag', name: 'question', required: true, type: 'text' },
        richText({ label: 'Antwoord', name: 'answer', required: true }),
        {
            admin: { position: 'sidebar' },
            label: 'Groep',
            name: 'group',
            relationTo: 'question-groups',
            type: 'relationship',
        },
        oldRecord(),
    ],
    labels: { plural: 'Vragen', singular: 'Vraag' },
    orderable: true,
    slug: 'questions',
    versions: VERSIONS_WITH_DRAFTS,
};
