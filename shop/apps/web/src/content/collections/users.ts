import type { CollectionConfig } from 'payload';

import { medusaStaff } from '~/content/sign-in/strategy';

const signedIn: NonNullable<CollectionConfig['access']>['admin'] = ({ req }) =>
    req.user !== null;
const nobody = () => false;

export const users: CollectionConfig = {
    access: {
        admin: signedIn,
        create: nobody,
        delete: nobody,
        read: signedIn,
        unlock: nobody,
        update: nobody,
    },
    admin: { hidden: true, useAsTitle: 'name' },
    auth: { disableLocalStrategy: true, strategies: [medusaStaff] },
    fields: [
        { name: 'medusaId', required: true, type: 'text', unique: true },
        { name: 'name', required: true, type: 'text' },
        { name: 'role', type: 'text', virtual: true },
    ],
    labels: { plural: 'Medewerkers', singular: 'Medewerker' },
    slug: 'users',
};
