import type { GroupField } from 'payload';

import { hasTarget, link } from './link';
import type { FieldSettings } from './settings';

export const ButtonLook = { Button: 'primary', Arrow: 'link' } as const;

export type ButtonLook = (typeof ButtonLook)[keyof typeof ButtonLook];

export function button(settings: Partial<FieldSettings> = {}): GroupField {
    return link({ label: 'Knop', name: 'button', ...settings }, [
        {
            admin: {
                condition: hasTarget,
                description:
                    'Een gevulde knop of een gewone link met een pijl. Op een pagina met een eigen ontwerp ligt dit soms vast.',
                isClearable: false,
            },
            defaultValue: ButtonLook.Button,
            enumName: 'button_look',
            label: 'Soort',
            name: 'look',
            options: [
                { label: 'Knop', value: ButtonLook.Button },
                { label: 'Link met pijl', value: ButtonLook.Arrow },
            ],
            required: true,
            type: 'select',
        },
    ]);
}
