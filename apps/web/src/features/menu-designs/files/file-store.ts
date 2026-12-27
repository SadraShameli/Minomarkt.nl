import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    stat,
    writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

type FileContent = Uint8Array<ArrayBuffer>;

const FOLDER = path.join(tmpdir(), 'menu-bestanden');
const MOST_FILES = 200;
const NOT_THERE = 'ENOENT';

const making = new Map<string, Promise<FileContent>>();

function isNotThere(error: unknown): boolean {
    return (
        error instanceof Error && 'code' in error && error.code === NOT_THERE
    );
}

export function fingerprintOf(parts: unknown): string {
    return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

async function readKept(fingerprint: string): Promise<FileContent | null> {
    try {
        return new Uint8Array(await readFile(path.join(FOLDER, fingerprint)));
    } catch (error) {
        if (!isNotThere(error)) {
            console.error('A kept menu file could not be read.', error);
        }
        return null;
    }
}

async function ageOf(name: string) {
    const address = path.join(FOLDER, name);
    try {
        return [{ madeAt: (await stat(address)).mtimeMs, address }];
    } catch (error) {
        if (isNotThere(error)) {
            return [];
        }
        throw error;
    }
}

async function removeOldest(): Promise<void> {
    const names = await readdir(FOLDER);
    if (names.length <= MOST_FILES) {
        return;
    }
    const files = (await Promise.all(names.map(ageOf))).flat();
    const oldest = files
        .toSorted((one, other) => other.madeAt - one.madeAt)
        .slice(MOST_FILES);
    await Promise.all(
        oldest.map(({ address }) => rm(address, { force: true })),
    );
}

async function keep(fingerprint: string, content: FileContent): Promise<void> {
    const address = path.join(FOLDER, fingerprint);
    const unfinished = `${address}.${randomUUID()}`;
    try {
        await mkdir(FOLDER, { recursive: true });
        await writeFile(unfinished, content);
        await rename(unfinished, address);
        await removeOldest();
    } catch (error) {
        console.error('A menu file could not be kept.', error);
    }
}

async function readOrMake(
    fingerprint: string,
    make: () => Promise<FileContent>,
): Promise<FileContent> {
    const kept = await readKept(fingerprint);
    if (kept !== null) {
        return kept;
    }
    const content = await make();
    await keep(fingerprint, content);
    return content;
}

export function makeOnce(
    fingerprint: string,
    make: () => Promise<FileContent>,
): Promise<FileContent> {
    const busy = making.get(fingerprint);
    if (busy !== undefined) {
        return busy;
    }
    const work = readOrMake(fingerprint, make).finally(() => {
        making.delete(fingerprint);
    });
    making.set(fingerprint, work);
    return work;
}
