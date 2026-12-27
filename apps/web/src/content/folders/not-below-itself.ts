import {
    APIError,
    type CollectionBeforeValidateHook,
    type PayloadRequest,
} from 'payload';
import { extractID } from 'payload/shared';
import * as z from 'zod';

const FolderId = z.union([z.number(), z.string()]);
type FolderId = z.infer<typeof FolderId>;

const Saved = z.object({ id: FolderId });

const FOLDERS = 'payload-folders';

const BELOW_ITSELF =
    'Een map kan niet in zichzelf staan, en ook niet in een map die eronder staat. Kies een andere map.';

async function readParent(
    id: FolderId,
    req: PayloadRequest,
): Promise<FolderId | null> {
    const { folder } = await req.payload.findByID({
        collection: FOLDERS,
        depth: 0,
        id,
        req,
    });
    return folder ? FolderId.parse(extractID(folder)) : null;
}

export const notBelowItself: CollectionBeforeValidateHook = async ({
    data,
    operation,
    originalDoc,
    req,
}) => {
    if (operation === 'create' || !data?.folder) {
        return;
    }
    const own = String(Saved.parse(originalDoc).id);
    const seen = new Set<string>();
    let above: FolderId | null = FolderId.parse(extractID(data.folder));
    while (above !== null && !seen.has(String(above))) {
        if (String(above) === own) {
            throw new APIError(BELOW_ITSELF, 400, undefined, true);
        }
        seen.add(String(above));
        above = await readParent(above, req);
    }
};
