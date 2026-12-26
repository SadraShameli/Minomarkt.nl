import { join, parse } from 'node:path';

import {
    dynamicImport,
    isExcludedResourceFile,
    readDir,
} from '@medusajs/framework/utils';
import { z } from 'zod';

const PROGRAM_FILE = /(?<!\.d)\.[jt]s$/;

const LoadedFile = z.object({ default: z.unknown().optional() });

export interface NamedFile {
    readonly name: string;
    readonly value: unknown;
}

export async function loadNamedFiles(folder: string): Promise<NamedFile[]> {
    const entries = await readDir(folder, { ignoreMissing: true });
    const names = entries
        .map(({ name }) => name)
        .filter(
            (name) =>
                PROGRAM_FILE.test(name) && !isExcludedResourceFile(name),
        )
        .toSorted();
    const loaded: NamedFile[] = [];
    for (const name of names) {
        const file: unknown = await dynamicImport(join(folder, name));
        loaded.push({
            name: parse(name).name,
            value: LoadedFile.parse(file).default,
        });
    }
    return loaded;
}

export async function loadFolder(folder: string): Promise<unknown[]> {
    return (await loadNamedFiles(folder)).map(({ value }) => value);
}
