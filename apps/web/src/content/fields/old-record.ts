import type { NumberField } from 'payload';

export function oldRecord(): NumberField {
    return {
        disableDuplicate: true,
        hidden: true,
        name: 'oldId',
        type: 'number',
        unique: true,
    };
}
