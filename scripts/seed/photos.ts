import path from 'node:path';

import { NO_REFRESH } from '@minomarkt/web/src/content/hooks/refresh';
import config from '@minomarkt/web/src/payload.config';
import { getPayload } from 'payload';

import { photoFile, photos } from './catalogue.ts';

const payload = await getPayload({ config });
const { totalDocs } = await payload.count({ collection: 'media' });
if (totalDocs === 0) {
    for (const { key, text } of photos) {
        const file = photoFile(key);
        await payload.create({
            collection: 'media',
            context: NO_REFRESH,
            data: {
                alternativeText: text,
                oldAddress: `/wp-content/uploads/proefkeuken/${file}`,
                onlyDecoration: text === null,
            },
            filePath: path.join(import.meta.dirname, 'photos', file),
            overwriteExistingFiles: true,
        });
    }
}
await payload.destroy();
