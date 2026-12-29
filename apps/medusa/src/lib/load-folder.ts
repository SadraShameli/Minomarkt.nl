import path from 'node:path';

import {
    dynamicImport,
    isExcludedResourceFile,
    readDir,
} from '@medusajs/framework/utils';
import { z } from 'zod';

const PROGRAM_FILE = /(?<!\.d)\.[jt]s$/;

const LoadedFile = z.object({ default: z.unknown().optional() });

export async function loadFolder(folder: string): Promise<unknown[]> {
    const entries = await readDir(folder, { ignoreMissing: true });
    const names = entries
        .map(({ name }) => name)
        .filter(
            (name) => PROGRAM_FILE.test(name) && !isExcludedResourceFile(name),
        )
        .toSorted();
    return Promise.all(
        names.map(async (name) => {
            const file: unknown = await dynamicImport(path.join(folder, name));
            return LoadedFile.parse(file).default;
        }),
    );
}
