import type { CollectionConfig, DateField } from 'payload';

import { nobody } from '~/content/access/nobody';
import { ownerOnly } from '~/content/access/owner';

function moment(name: string, label: string): DateField {
    return {
        admin: { date: { displayFormat: 'd MMMM yyyy HH:mm' } },
        index: true,
        label,
        name,
        required: true,
        type: 'date',
    };
}

export const unknownAddresses: CollectionConfig = {
    access: {
        create: nobody,
        delete: ownerOnly,
        read: ownerOnly,
        update: nobody,
    },
    admin: {
        defaultColumns: [
            'address',
            'times',
            'lastSeen',
            'firstSeen',
            'makeRedirect',
        ],
        description:
            'Adressen die iemand opende maar die niet bestaan. Maak een doorverwijzing als er een goede pagina voor is.',
        listSearchableFields: ['address'],
        useAsTitle: 'address',
    },
    defaultSort: '-times',
    disableDuplicate: true,
    fields: [
        {
            index: true,
            label: 'Adres',
            name: 'address',
            required: true,
            type: 'text',
            unique: true,
        },
        {
            index: true,
            label: 'Aantal keer',
            name: 'times',
            required: true,
            type: 'number',
        },
        moment('firstSeen', 'Eerst gezien'),
        moment('lastSeen', 'Laatst gezien'),
        {
            admin: {
                components: {
                    Cell: '/content/admin/make-redirect#MakeRedirectInList',
                    Field: '/content/admin/make-redirect#MakeRedirect',
                },
            },
            label: 'Doorverwijzing',
            name: 'makeRedirect',
            type: 'ui',
        },
    ],
    labels: { plural: 'Onbekende adressen', singular: 'Onbekend adres' },
    slug: 'unknown-addresses',
};
