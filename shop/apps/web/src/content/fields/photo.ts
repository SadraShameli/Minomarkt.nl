import type { UploadField } from 'payload';

import { adminOf, type FieldSettings } from './settings';

export function photo({
    condition,
    description,
    label = 'Foto',
    name = 'photo',
    required = false,
}: Partial<FieldSettings> = {}): UploadField {
    return {
        admin: adminOf({ condition, description }),
        label,
        name,
        relationTo: 'media',
        required,
        type: 'upload',
    };
}
