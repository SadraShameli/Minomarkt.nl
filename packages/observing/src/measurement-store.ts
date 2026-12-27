import { randomBytes } from 'node:crypto';
import {
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    stat,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';

import { MeasuredWork } from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import { type Profile, ProfileClock } from './profile.ts';

const DAY = 24 * 60 * 60 * 1000;
const DAYS_KEPT = 14;
const MOST_FILES = 500;
const MOST_BYTES = 50 * 1024 ** 2;
const ABOUT = 'about.json';
const PIECE = '.piece.gz';
const NAME = /^\d{8}T\d{6}-[\da-f]{6}$/;

const pack = promisify(gzip);
const unpack = promisify(gunzip);

export const Measuring = z.object({
    clock: z.enum(ProfileClock),
    endsAt: z.iso.datetime(),
    kind: z.enum(MeasuredWork).nullable(),
    name: z.string().regex(NAME),
    periodMilliseconds: z.int().min(1).max(100),
    sharePercent: z.number().min(0.01).max(100),
    slowerThanMilliseconds: z.int().nonnegative().nullable(),
    startedAt: z.iso.datetime(),
});

export type Measuring = z.infer<typeof Measuring>;

const Piece = z.object({
    address: z.string(),
    kind: z.enum(MeasuredWork),
    milliseconds: z.number(),
    processorMilliseconds: z.number(),
    profile: z.custom<Profile>(
        (value) =>
            typeof value === 'object' && value !== null && 'nodes' in value,
    ),
});

export type Piece = z.infer<typeof Piece>;

interface Usage {
    readonly bytes: number;
    readonly files: number;
}

export function newName(now: Date): string {
    const moment = now.toISOString().replaceAll(/[-:]|\.\d+Z$/g, '');
    return `${moment}-${randomBytes(3).toString('hex')}`;
}

function isMissing(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

export class MeasurementStore {
    readonly #folder: string;

    constructor(folder: string) {
        this.#folder = folder;
    }

    async open(measuring: Measuring): Promise<void> {
        await mkdir(path.join(this.#folder, measuring.name), {
            recursive: true,
        });
        await this.#write(
            path.join(measuring.name, ABOUT),
            JSON.stringify(measuring),
        );
    }

    async close(name: string, now: Date): Promise<void> {
        const about = await this.#readAbout(name);
        if (about !== null && about.endsAt > now.toISOString()) {
            await this.#write(
                path.join(name, ABOUT),
                JSON.stringify({ ...about, endsAt: now.toISOString() }),
            );
        }
    }

    async add(name: string, piece: Piece): Promise<void> {
        const file = `${randomBytes(8).toString('hex')}${PIECE}`;
        await this.#write(
            path.join(name, file),
            await pack(JSON.stringify(piece)),
        );
    }

    async isFull(): Promise<boolean> {
        const usages = await Promise.all(
            (await this.#names()).map((name) => this.#usage(name)),
        );
        const files = usages.reduce((sum, usage) => sum + usage.files, 0);
        const bytes = usages.reduce((sum, usage) => sum + usage.bytes, 0);
        return files >= MOST_FILES || bytes >= MOST_BYTES;
    }

    async list(): Promise<readonly (Measuring & Usage)[]> {
        const found = await Promise.all(
            (await this.#names()).map(async (name) => {
                const about = await this.#readAbout(name);
                return about && { ...about, ...(await this.#usage(name)) };
            }),
        );
        return found
            .filter((measurement) => measurement !== null)
            .toSorted((one, two) => two.name.localeCompare(one.name));
    }

    async read(name: string): Promise<readonly Piece[] | null> {
        if (!NAME.test(name)) {
            return null;
        }
        const files = await this.#files(name);
        if (files === null) {
            return null;
        }
        const pieces: Piece[] = [];
        for (const file of files) {
            const packed = await readFile(path.join(this.#folder, name, file));
            pieces.push(
                Piece.parse(JSON.parse((await unpack(packed)).toString())),
            );
        }
        return pieces;
    }

    async remove(name: string): Promise<boolean> {
        if (!NAME.test(name) || !(await this.#names()).includes(name)) {
            return false;
        }
        await rm(path.join(this.#folder, name), { recursive: true });
        return true;
    }

    async removeOld(now: Date): Promise<number> {
        const oldest = newName(new Date(now.getTime() - DAYS_KEPT * DAY));
        const old = (await this.#names()).filter(
            (name) => name.slice(0, 15) < oldest.slice(0, 15),
        );
        await Promise.all(old.map((name) => this.remove(name)));
        return old.length;
    }

    async #names(): Promise<readonly string[]> {
        try {
            return (await readdir(this.#folder)).filter((name) =>
                NAME.test(name),
            );
        } catch (error) {
            if (isMissing(error)) {
                return [];
            }
            throw error;
        }
    }

    async #files(name: string): Promise<readonly string[] | null> {
        try {
            const files = await readdir(path.join(this.#folder, name));
            return files.filter((file) => file.endsWith(PIECE));
        } catch (error) {
            if (isMissing(error)) {
                return null;
            }
            throw error;
        }
    }

    async #usage(name: string): Promise<Usage> {
        const files = (await this.#files(name)) ?? [];
        const sizes = await Promise.all(
            files.map(
                async (file) =>
                    (await stat(path.join(this.#folder, name, file))).size,
            ),
        );
        return {
            bytes: sizes.reduce((sum, size) => sum + size, 0),
            files: files.length,
        };
    }

    async #readAbout(name: string): Promise<Measuring | null> {
        try {
            const text = await readFile(
                path.join(this.#folder, name, ABOUT),
                'utf8',
            );
            return Measuring.parse(JSON.parse(text));
        } catch (error) {
            if (isMissing(error)) {
                return null;
            }
            throw error;
        }
    }

    async #write(file: string, content: string | Uint8Array): Promise<void> {
        const place = path.join(this.#folder, file);
        const partial = `${place}.${randomBytes(4).toString('hex')}.partial`;
        await writeFile(partial, content);
        await rename(partial, place);
    }
}
