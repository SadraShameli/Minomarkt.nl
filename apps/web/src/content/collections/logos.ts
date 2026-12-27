import type { CollectionConfig } from 'payload';

import { CONTENT_ACCESS } from '~/content/access/content';
import { FieldView, linkTarget, newTab } from '~/content/fields/link';
import { oldRecord } from '~/content/fields/old-record';
import { photo } from '~/content/fields/photo';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

export const logos: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: { defaultColumns: ['name', '_status'], useAsTitle: 'name' },
    fields: [
        { label: 'Naam', name: 'name', required: true, type: 'text' },
        photo({ label: 'Logo', name: 'picture', required: true }),
        {
            custom: { view: FieldView.Link },
            fields: [...linkTarget(false), newTab()],
            label: 'Link',
            name: 'link',
            type: 'group',
        },
        oldRecord(),
    ],
    labels: { plural: "Logo's van partners", singular: 'Logo van een partner' },
    orderable: true,
    slug: 'logos',
    versions: VERSIONS_WITH_DRAFTS,
};
