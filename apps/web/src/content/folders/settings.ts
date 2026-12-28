import type { CollectionConfig, Config, SanitizedConfig } from 'payload';

import { ownerOnly } from '~/content/access';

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
            beforeDelete: [
                onlyEmpty,
                ...(collection.hooks?.beforeDelete ?? []),
            ],
            beforeValidate: [
                notBelowItself,
                ...(collection.hooks?.beforeValidate ?? []),
            ],
        },
        labels: { plural: 'Mappen', singular: 'Map' },
    };
}

export function nameFoldersInDutch(config: SanitizedConfig): SanitizedConfig {
    for (const { fields } of config.collections) {
        for (const field of fields) {
            if ('label' in field && field.label === 'Folder') {
                field.label = 'Map';
            }
        }
    }
    return config;
}

export const FOLDER_SETTINGS: NonNullable<Config['folders']> = {
    browseByFolder: true,
    collectionOverrides: [guardFolders],
    collectionSpecific: false,
};
