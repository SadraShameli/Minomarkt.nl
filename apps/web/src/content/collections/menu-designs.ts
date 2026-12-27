import type {
    CollectionConfig,
    GroupField,
    TextFieldSingleValidation,
} from 'payload';

import { CONTENT_ACCESS } from '~/content/access';
import { isInDutch } from '~/content/fields/address';
import { designs } from '~/content/lists/designs';
import { VERSIONS_WITH_DRAFTS } from '~/content/utilities/versions';

const DESIGN_FIELD = 'design';

const checkName: TextFieldSingleValidation = (name, { req }) =>
    !isInDutch(req) || Boolean(name?.trim()) || 'Vul een naam in.';

export const menuDesigns: CollectionConfig = {
    access: CONTENT_ACCESS,
    admin: {
        defaultColumns: ['name', DESIGN_FIELD, 'on', '_status'],
        description:
            'De volgorde in deze lijst is de volgorde op het menubord. Sleep een ontwerp om die te veranderen.',
        useAsTitle: 'name',
    },
    fields: [
        {
            admin: {
                description:
                    'In een andere taal mag dit leeg blijven: dan staat er de gewone naam van het ontwerp.',
            },
            label: 'Naam',
            localized: true,
            name: 'name',
            required: true,
            type: 'text',
            validate: checkName,
        },
        {
            admin: { isClearable: false },
            label: 'Ontwerp',
            name: DESIGN_FIELD,
            options: designs.map(({ label, slug }) => ({ label, value: slug })),
            required: true,
            type: 'select',
        },
        {
            admin: {
                description:
                    'Zet dit uit om het ontwerp te bewaren zonder het te tonen.',
                position: 'sidebar',
            },
            defaultValue: true,
            label: 'Op het menubord',
            name: 'on',
            type: 'checkbox',
        },
        ...designs.map(({ fields, label, slug }): GroupField => ({
            admin: { condition: (data) => data[DESIGN_FIELD] === slug },
            fields,
            label,
            name: slug,
            type: 'group',
        })),
    ],
    labels: { plural: 'Menu-ontwerpen', singular: 'Menu-ontwerp' },
    orderable: true,
    slug: 'menu-designs',
    versions: VERSIONS_WITH_DRAFTS,
};
