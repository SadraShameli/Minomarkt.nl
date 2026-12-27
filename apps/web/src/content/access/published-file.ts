import path from 'node:path';

import type { AccessArgs } from 'payload';
import * as z from 'zod';

import { ownerOnly } from './owner';

const AskedFile = z.object({
    filename: z
        .string()
        .min(1)
        .refine((name) => path.basename(name) === name),
});

export function ownerOrPublishedFile({
    data,
    isReadingStaticFile,
    req,
}: AccessArgs): boolean {
    return isReadingStaticFile === true
        ? AskedFile.safeParse(data).success
        : ownerOnly({ req });
}
