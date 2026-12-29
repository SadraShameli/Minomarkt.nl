import type { CollectionConfig, TextFieldSingleValidation } from 'payload';
import * as z from 'zod';

import { ownerOnly, ownerOrPublishedFile } from '~/content/access';
import { checkPhoto } from '~/content/hooks/check-photo';
import { cleanSvg } from '~/content/hooks/clean-svg';
import {
    keepOnlyFocusPoint,
    storeFocusPoint,
} from '~/content/hooks/focus-point';
import { nameReplacedPhoto } from '~/content/hooks/new-file-name';
import { markChange, passOnChange } from '~/content/hooks/photo-changed';
import { refuseUsedPhoto } from '~/content/hooks/photo-in-use';
import { refuseInDutch } from '~/content/hooks/refuse-file';
import { onlyOpenSafeKinds } from '~/content/utilities/file-headers';
import { answerMissingFile } from '~/content/utilities/missing-file';
import { isShownKind } from '~/content/utilities/photo-kinds';
import { environment } from '~/environment';

const LONGEST_SIDE_PIXELS = 6000;

const FileFacts = z.object({ mimeType: z.string().nullish() });

function isOtherFile(data: unknown): boolean {
    const { mimeType } = FileFacts.parse(data);
    return Boolean(mimeType) && !isShownKind(mimeType);
}

const describesPhoto: TextFieldSingleValidation = (value, { data, req }) =>
    Boolean(value?.trim()) ||
    !isShownKind(FileFacts.parse(data).mimeType) ||
    req.t('validation:required');

export const media: CollectionConfig = {
    access: {
        create: ownerOnly,
        delete: ownerOnly,
        read: ownerOrPublishedFile,
        update: ownerOnly,
    },
    admin: {
        defaultColumns: ['filename', 'alternativeText', 'folder', 'updatedAt'],
        description:
            "Foto's en alle andere bestanden, zoals een pdf, Word, Excel, geluid of video. Wie het adres van een bestand heeft, kan het openen.",
        listSearchableFields: ['filename', 'alternativeText'],
    },
    disableDuplicate: true,
    fields: [
        {
            admin: {
                condition: (data) =>
                    data.onlyDecoration !== true && !isOtherFile(data),
                description:
                    'Alleen nodig bij een foto. Zeg kort wat er te zien is, voor wie de foto niet kan zien. Bijvoorbeeld: "Pizza met champignons op een houten plank".',
            },
            label: 'Beschrijving',
            localized: true,
            name: 'alternativeText',
            required: true,
            type: 'text',
            validate: describesPhoto,
        },
        {
            admin: {
                condition: (data) => !isOtherFile(data),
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
        { hidden: true, name: 'changedBy', type: 'text' },
    ],
    folders: true,
    hooks: {
        afterChange: [passOnChange],
        afterError: [refuseInDutch],
        beforeChange: [storeFocusPoint, markChange],
        beforeDelete: [refuseUsedPhoto],
        beforeOperation: [
            keepOnlyFocusPoint,
            cleanSvg,
            checkPhoto,
            nameReplacedPhoto,
        ],
    },
    labels: { plural: 'Media', singular: 'Bestand' },
    slug: 'media',
    upload: {
        allowRestrictedFileTypes: true,
        crop: false,
        displayPreview: true,
        formatOptions: { format: 'webp', options: { quality: 95 } },
        handlers: [answerMissingFile],
        modifyResponseHeaders: onlyOpenSafeKinds,
        pasteURL: false,
        resizeOptions: {
            fit: 'inside',
            height: LONGEST_SIDE_PIXELS,
            width: LONGEST_SIDE_PIXELS,
            withoutEnlargement: true,
        },
        staticDir: environment.MEDIA_FOLDER,
    },
};
