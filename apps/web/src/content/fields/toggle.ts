import type { CheckboxField } from 'payload';

import { adminOf, type FieldSettings } from './settings';

interface ToggleSettings extends Omit<FieldSettings, 'required'> {
    readonly startsOn?: boolean;
}

export function toggle({
    condition,
    description,
    label,
    name,
    startsOn = true,
}: ToggleSettings): CheckboxField {
    return {
        admin: adminOf({ condition, description }),
        defaultValue: startsOn,
        label,
        name,
        type: 'checkbox',
    };
}
