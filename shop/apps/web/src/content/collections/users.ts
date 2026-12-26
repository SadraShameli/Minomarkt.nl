import type { CollectionConfig } from 'payload';

const nobody = () => false;

export const users: CollectionConfig = {
    access: {
        admin: nobody,
        create: nobody,
        delete: nobody,
        read: nobody,
        unlock: nobody,
        update: nobody,
    },
    admin: { hidden: true, useAsTitle: 'name' },
    auth: { disableLocalStrategy: true },
    fields: [
        { name: 'medusaId', required: true, type: 'text', unique: true },
        { name: 'name', required: true, type: 'text' },
    ],
    labels: { plural: 'Medewerkers', singular: 'Medewerker' },
    slug: 'users',
};
