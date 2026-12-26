import { join } from 'node:path';

import {
    dynamicImport,
    isExcludedResourceFile,
    readDir,
} from '@medusajs/framework/utils';
import { z } from 'zod';

const PROGRAM_FILE = /(?<!\.d)\.[jt]s$/;

const LoadedFile = z.object({ default: z.unknown() });

export async function loadFolder(folder: string): Promise<unknown[]> {
    const entries = await readDir(folder, { ignoreMissing: true });
    const names = entries
        .map(({ name }) => name)
        .filter(
            (name) =>
                PROGRAM_FILE.test(name) && !isExcludedResourceFile(name),
        )
        .toSorted();
    const loaded: unknown[] = [];
    for (const name of names) {
        const file: unknown = await dynamicImport(join(folder, name));
        loaded.push(LoadedFile.parse(file).default);
    }
    return loaded;
}
