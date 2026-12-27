import type { UploadField } from 'payload';

import { ONLY_PHOTOS } from '~/content/utilities/photo-kinds';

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
        filterOptions: ONLY_PHOTOS,
        label,
        name,
        relationTo: 'media',
        required,
        type: 'upload',
    };
}
