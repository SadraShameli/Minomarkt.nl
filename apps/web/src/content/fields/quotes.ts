import type { RelationshipField } from 'payload';

export function quotes(): RelationshipField {
    return {
        admin: {
            description:
                'Staan op de pagina, in deze volgorde. Leeg: alle uitgelichte quotes.',
        },
        filterOptions: { _status: { equals: 'published' } },
        hasMany: true,
        label: 'Uitgelichte quotes',
        name: 'quotes',
        relationTo: 'quotes',
        type: 'relationship',
    };
}
