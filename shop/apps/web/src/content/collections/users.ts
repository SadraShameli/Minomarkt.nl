import type { CollectionConfig } from 'payload';

import { nobody } from '~/content/access/nobody';
import { ownerOnly } from '~/content/access/owner';
import { medusaStaff } from '~/content/sign-in/strategy';

export const users: CollectionConfig = {
    access: {
        admin: ownerOnly,
        create: nobody,
        delete: nobody,
        read: ownerOnly,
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
