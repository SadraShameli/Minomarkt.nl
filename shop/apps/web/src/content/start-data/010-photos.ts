import { join, resolve } from 'node:path';

import { NO_REFRESH } from '~/content/hooks/refresh';

import {
    photoFolders,
    photos,
} from '../../../../../infra/start-data/data/photos';
import { photoAddress } from './finder';
import { ensure, load } from './tools';

const FOLDERS = 'payload-folders';
const FILES = resolve(
    import.meta.dirname,
    '../../../../../infra/start-data/data/photos',
);

await load(async (payload) => {
    const folders = new Map<string, number>();
    for (const { key, name, parent } of photoFolders) {
        const folder = parent === null ? null : (folders.get(parent) ?? null);
        folders.set(
            key,
            await ensure(
                payload,
                FOLDERS,
                { name: { equals: name } },
                { folder, name },
            ),
        );
    }
    for (const { alternativeText, file, folder } of photos) {
        const oldAddress = photoAddress(file);
        const { totalDocs } = await payload.count({
            collection: 'media',
            where: { oldAddress: { equals: oldAddress } },
        });
        if (totalDocs === 0) {
            await payload.create({
                collection: 'media',
                context: NO_REFRESH,
                data: {
                    alternativeText,
                    folder: folders.get(folder),
                    oldAddress,
                    onlyDecoration: alternativeText === null,
                },
                filePath: join(FILES, file),
            });
        }
    }
});
