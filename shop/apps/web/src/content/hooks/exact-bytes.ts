import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import type {
    CollectionAfterChangeHook,
    CollectionBeforeChangeHook,
    RequestContext,
} from 'payload';
import * as z from 'zod';

const EXACT_BYTES = 'exactBytes';

const Saved = z.object({ filename: z.string() });

export function withExactBytes(bytes: Buffer): RequestContext {
    return { [EXACT_BYTES]: bytes };
}

export const keepExactSize: CollectionBeforeChangeHook = ({
    context,
    data,
}) => {
    const bytes = context[EXACT_BYTES];
    return Buffer.isBuffer(bytes) ? { ...data, filesize: bytes.length } : data;
};

export const writeExactBytes: CollectionAfterChangeHook = async ({
    collection,
    context,
    doc,
}): Promise<unknown> => {
    const bytes = context[EXACT_BYTES];
    if (Buffer.isBuffer(bytes)) {
        const { staticDir } = collection.upload;
        if (staticDir === undefined) {
            throw new Error(`${collection.slug} has no folder for its files.`);
        }
        const { filename } = Saved.parse(doc);
        await writeFile(path.join(staticDir, filename), bytes);
    }
    return doc;
};
