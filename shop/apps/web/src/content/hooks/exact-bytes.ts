import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type {
    CollectionAfterChangeHook,
    CollectionBeforeChangeHook,
    RequestContext,
} from 'payload';

const EXACT_BYTES = 'exactBytes';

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
}) => {
    const bytes = context[EXACT_BYTES];
    if (Buffer.isBuffer(bytes)) {
        await writeFile(join(collection.upload.staticDir, doc.filename), bytes);
    }
    return doc;
};
