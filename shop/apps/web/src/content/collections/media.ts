import type { CollectionConfig } from 'payload';

import { ownerOnly } from '~/content/access/owner';
import { ownerOrPublishedFile } from '~/content/access/published-file';
import { checkPhoto, PHOTO_KINDS } from '~/content/hooks/check-photo';
import { cleanSvg } from '~/content/hooks/clean-svg';
import { keepOnlyFocusPoint } from '~/content/hooks/focus-point';
import { refuseInDutch } from '~/content/hooks/refuse-file';
import { environment } from '~/environment';

const LONGEST_SIDE_PIXELS = 6000;

export const media: CollectionConfig = {
    access: {
        create: ownerOnly,
        delete: ownerOnly,
        read: ownerOrPublishedFile,
        update: ownerOnly,
    },
    admin: {
        defaultColumns: ['filename', 'alternativeText', 'folder', 'updatedAt'],
        listSearchableFields: ['filename', 'alternativeText'],
    },
    disableDuplicate: true,
    fields: [
        {
            admin: {
                condition: (data) => data.onlyDecoration !== true,
                description:
                    'Zeg kort wat er te zien is, voor wie de foto niet kan zien. Bijvoorbeeld: "Pizza met champignons op een houten plank".',
            },
            label: 'Beschrijving',
            name: 'alternativeText',
            required: true,
            type: 'text',
        },
        {
            admin: {
                description:
                    'Zet dit aan als de foto niets vertelt en alleen mooi staat. Een beschrijving is dan niet nodig.',
            },
            defaultValue: false,
            label: 'Alleen versiering',
            name: 'onlyDecoration',
            type: 'checkbox',
        },
        { hidden: true, name: 'oldAddress', type: 'text', unique: true },
        { hidden: true, name: 'oldId', type: 'number', unique: true },
    ],
    folders: true,
    hooks: {
        afterError: [refuseInDutch],
        beforeOperation: [keepOnlyFocusPoint, cleanSvg, checkPhoto],
    },
    labels: { plural: "Foto's", singular: 'Foto' },
    slug: 'media',
    upload: {
        crop: false,
        displayPreview: true,
        formatOptions: { format: 'webp', options: { quality: 95 } },
        mimeTypes: [...PHOTO_KINDS, 'image/svg+xml'],
        pasteURL: false,
        resizeOptions: {
            fit: 'inside',
            height: LONGEST_SIDE_PIXELS,
            width: LONGEST_SIDE_PIXELS,
            withoutEnlargement: true,
        },
        staticDir: environment.PHOTOS_FOLDER,
    },
};
