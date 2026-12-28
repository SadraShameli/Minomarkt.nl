import type { Field, GroupField } from 'payload';

import { adminOf } from './settings';

interface PartSettings {
    readonly description?: string;
    readonly label: string;
    readonly name: string;
}

export function part(
    { description, label, name }: PartSettings,
    fields: Field[],
): GroupField {
    return {
        admin: adminOf({ description }),
        fields: [
            {
                admin: {
                    description: 'Uit: dit deel staat niet op de pagina.',
                },
                defaultValue: true,
                label: 'Dit deel tonen',
                name: 'isShown',
                type: 'checkbox',
            },
            ...fields,
        ],
        label,
        name,
        type: 'group',
    };
}
