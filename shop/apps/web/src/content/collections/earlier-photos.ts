import { join } from 'node:path';

import type { CollectionConfig } from 'payload';

import { nobody } from '~/content/access/nobody';
import { ownerOnly } from '~/content/access/owner';
import { keepExactSize, writeExactBytes } from '~/content/hooks/exact-bytes';
import { environment } from '~/environment';

export const EARLIER_PHOTOS = 'earlier-photos';

export const earlierPhotos: CollectionConfig = {
    access: {
        create: nobody,
        delete: nobody,
        read: ownerOnly,
        update: nobody,
    },
    admin: { hidden: true },
    disableDuplicate: true,
    fields: [
        { index: true, name: 'photoId', required: true, type: 'number' },
        { name: 'alternativeText', type: 'text' },
        { name: 'onlyDecoration', type: 'checkbox' },
        { name: 'photoFocalX', type: 'number' },
        { name: 'photoFocalY', type: 'number' },
    ],
    hooks: {
        afterChange: [writeExactBytes],
        beforeChange: [keepExactSize],
    },
    labels: { plural: "Vorige foto's", singular: 'Vorige foto' },
    slug: EARLIER_PHOTOS,
    upload: {
        crop: false,
        focalPoint: false,
        pasteURL: false,
        staticDir: join(environment.PHOTOS_FOLDER, 'earlier'),
    },
};
