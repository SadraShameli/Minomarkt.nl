import type { CollectionConfig } from 'payload';

import { ownerOnly } from '~/content/access/owner';
import { ownerOrPublishedFile } from '~/content/access/published-file';
import { checkPhoto, PHOTO_KINDS } from '~/content/hooks/check-photo';
import { cleanSvg } from '~/content/hooks/clean-svg';
import {
    forgetEarlierPhotos,
    holdReplacedPhoto,
    keepReplacedPhoto,
    putEarlierPhotoBack,
} from '~/content/hooks/earlier-photo';
import { keepExactSize, writeExactBytes } from '~/content/hooks/exact-bytes';
import {
    keepOnlyFocusPoint,
    storeFocusPoint,
} from '~/content/hooks/focus-point';
import { markChange, passOnChange } from '~/content/hooks/photo-changed';
import { refuseUsedPhoto } from '~/content/hooks/photo-in-use';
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
    endpoints: [
        {
            handler: putEarlierPhotoBack,
            method: 'post',
            path: '/:id/put-earlier-back',
        },
    ],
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
        {
            admin: {
                condition: (data) => data.waitsForShop === true,
                description:
                    'De winkel gebruikt nog de vorige versie van deze foto. We geven de nieuwe vanzelf door. Sla de foto nog eens op om het nu te proberen.',
                position: 'sidebar',
                readOnly: true,
            },
            defaultValue: false,
            label: 'Nog doorgeven',
            name: 'waitsForShop',
            type: 'checkbox',
        },
        {
            admin: {
                components: {
                    Field: '/content/admin/earlier-photo#EarlierPhoto',
                },
                position: 'sidebar',
            },
            label: 'Vorige foto',
            name: 'earlierPhoto',
            type: 'ui',
        },
        { hidden: true, name: 'changedBy', type: 'text' },
        { hidden: true, name: 'oldAddress', type: 'text', unique: true },
        { hidden: true, name: 'oldId', type: 'number', unique: true },
    ],
    folders: true,
    hooks: {
        afterChange: [writeExactBytes, keepReplacedPhoto, passOnChange],
        afterDelete: [forgetEarlierPhotos],
        afterError: [refuseInDutch],
        beforeChange: [keepExactSize, storeFocusPoint, markChange],
        beforeDelete: [refuseUsedPhoto],
        beforeOperation: [
            keepOnlyFocusPoint,
            cleanSvg,
            checkPhoto,
            holdReplacedPhoto,
        ],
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
