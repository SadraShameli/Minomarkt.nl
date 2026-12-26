import type { CollectionConfig, Config } from 'payload';

import { ownerOnly } from '~/content/access/owner';

import { notBelowItself } from './not-below-itself';
import { onlyEmpty } from './only-empty';

export function guardFolders({
    collection,
}: {
    readonly collection: Omit<CollectionConfig, 'trash'>;
}): Omit<CollectionConfig, 'trash'> {
    return {
        ...collection,
        access: {
            create: ownerOnly,
            delete: ownerOnly,
            read: ownerOnly,
            update: ownerOnly,
        },
        hooks: {
            ...collection.hooks,
            beforeDelete: [onlyEmpty, ...(collection.hooks?.beforeDelete ?? [])],
            beforeValidate: [
                notBelowItself,
                ...(collection.hooks?.beforeValidate ?? []),
            ],
        },
        labels: { plural: 'Mappen', singular: 'Map' },
    };
}

export const FOLDER_SETTINGS: Config['folders'] = {
    browseByFolder: true,
    collectionOverrides: [guardFolders],
    collectionSpecific: false,
};
