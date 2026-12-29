import { stat } from 'node:fs/promises';
import path from 'node:path';

import { NotFound, type PayloadRequest } from 'payload';
import * as z from 'zod';

import { environment } from '~/environment';

const Absent = z.object({ code: z.enum(['ENOENT', 'ENAMETOOLONG']) });

async function isOnDisk(filename: string): Promise<boolean> {
    try {
        await stat(path.resolve(environment.MEDIA_FOLDER, filename));
        return true;
    } catch (error) {
        if (Absent.safeParse(error).success) {
            return false;
        }
        throw error;
    }
}

export async function answerMissingFile(
    req: PayloadRequest,
    { params: { filename } }: { readonly params: { filename: string } },
): Promise<void> {
    if (await isOnDisk(filename)) {
        return;
    }
    const listed = await req.payload.db.findOne({
        collection: 'media',
        req,
        where: { filename: { equals: filename } },
    });
    if (!listed) {
        throw new NotFound(req.t);
    }
}
