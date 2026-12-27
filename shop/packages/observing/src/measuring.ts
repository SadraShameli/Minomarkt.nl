import { subscribe } from 'node:diagnostics_channel';
import type { IncomingMessage, ServerResponse } from 'node:http';

import {
    MeasuredWork,
    type SpeedMeasurement,
} from '@minomarkt/shared/shapes/report';
import { z } from 'zod';

import { cleanAddress } from './clean.ts';
import {
    Measuring,
    MeasurementStore,
    newName,
    type Piece,
} from './measurement-store.ts';
import {
    joinProfiles,
    PieceProfiler,
    type Profile,
    ProfileClock,
    separateWaiting,
} from './profile.ts';
import { withRedis } from './redis.ts';

export type { Piece } from './measurement-store.ts';

const MEASURING_KEY = 'measuring:now';
const TIME_BETWEEN_LOOKS = 10_000;
const LONGEST_PIECE = 30_000;
const MINUTE = 60_000;

const DASHBOARD_PATHS = ['/admin', '/app', '/auth'];
const MACHINE_PATHS = [
    '/api',
    '/auth/customer',
    '/hooks',
    '/image',
    '/internal',
    '/monitoring',
    '/pdf',
    '/print',
    '/store',
    '/wp-json',
];
const SKIPPED_PATHS = [
    '/_next',
    '/health',
    '/internal/alive',
    '/internal/state',
];

export interface MeasuringPlace {
    readonly folder: string;
    readonly redis: string;
}

export const MeasuringWishes = z.object({
    clock: z.enum(ProfileClock).default(ProfileClock.Real),
    kind: z.enum(MeasuredWork).nullable().default(null),
    minutes: z.int().min(1).max(1440).default(15),
    periodMilliseconds: z.int().min(1).max(100).default(2),
    sharePercent: z.number().min(0.01).max(100).default(2),
    slowerThanMilliseconds: z.int().nonnegative().nullable().default(null),
});

export type MeasuringWishes = z.input<typeof MeasuringWishes>;

export class MeasurementsFull extends Error {
    constructor() {
        super('The files of measuring are full. Remove some first');
    }
}

export interface Measurements {
    readonly all: readonly SpeedMeasurement[];
    readonly running: SpeedMeasurement | null;
}

function shapeOf(
    measuring: Measuring,
    { bytes, files }: { bytes: number; files: number },
): SpeedMeasurement {
    const { endsAt, kind, name, sharePercent, startedAt } = measuring;
    return {
        bytes,
        endsAt,
        files,
        kind,
        name,
        sharePercent,
        slowerThanMilliseconds: measuring.slowerThanMilliseconds,
        startedAt,
    };
}

async function readNow(redisAddress: string): Promise<Measuring | null> {
    const text = await withRedis(redisAddress, (redis) =>
        redis.get(MEASURING_KEY),
    );
    const measuring =
        text === null ? null : Measuring.parse(JSON.parse(text));
    return measuring && measuring.endsAt > new Date().toISOString()
        ? measuring
        : null;
}

export async function startMeasuring(
    place: MeasuringPlace,
    wishes: MeasuringWishes = {},
): Promise<SpeedMeasurement> {
    const { minutes, ...chosen } = MeasuringWishes.parse(wishes);
    const store = new MeasurementStore(place.folder);
    const now = new Date();
    await stopMeasuring(place);
    await store.removeOld(now);
    if (await store.isFull()) {
        throw new MeasurementsFull();
    }
    const measuring: Measuring = {
        ...chosen,
        endsAt: new Date(now.getTime() + minutes * MINUTE).toISOString(),
        name: newName(now),
        startedAt: now.toISOString(),
    };
    await store.open(measuring);
    await withRedis(place.redis, (redis) =>
        redis.set(
            MEASURING_KEY,
            JSON.stringify(measuring),
            'PX',
            minutes * MINUTE,
        ),
    );
    return shapeOf(measuring, { bytes: 0, files: 0 });
}

export async function stopMeasuring({
    folder,
    redis: address,
}: MeasuringPlace): Promise<boolean> {
    const measuring = await readNow(address);
    if (measuring === null) {
        return false;
    }
    await withRedis(address, (redis) => redis.del(MEASURING_KEY));
    await new MeasurementStore(folder).close(measuring.name, new Date());
    return true;
}

export async function readMeasurements({
    folder,
    redis,
}: MeasuringPlace): Promise<Measurements> {
    const [found, now] = await Promise.all([
        new MeasurementStore(folder).list(),
        readNow(redis),
    ]);
    const all = found.map((measurement) => shapeOf(measurement, measurement));
    return {
        all,
        running: all.find(({ name }) => name === now?.name) ?? null,
    };
}

export async function removeMeasurement(
    place: MeasuringPlace,
    name: string,
): Promise<boolean> {
    if ((await readNow(place.redis))?.name === name) {
        await stopMeasuring(place);
    }
    return new MeasurementStore(place.folder).remove(name);
}

export function removeOldMeasurements(
    { folder }: Pick<MeasuringPlace, 'folder'>,
    now: Date,
): Promise<number> {
    return new MeasurementStore(folder).removeOld(now);
}

export async function readPieces(
    { folder }: Pick<MeasuringPlace, 'folder'>,
    name: string,
    addressPart = '',
): Promise<readonly Piece[] | null> {
    const pieces = await new MeasurementStore(folder).read(name);
    return (
        pieces?.filter(({ address }) => address.includes(addressPart)) ?? null
    );
}

export async function measurementFile(
    place: Pick<MeasuringPlace, 'folder'>,
    name: string,
    addressPart = '',
): Promise<string | null> {
    const pieces = await readPieces(place, name, addressPart);
    return pieces && JSON.stringify(joinPieces(pieces));
}

export function joinPieces(pieces: readonly Piece[]): Profile {
    return joinProfiles(
        pieces.map(({ address, profile }) => ({ name: address, profile })),
    );
}

function isUnder(path: string, parents: readonly string[]): boolean {
    return parents.some(
        (parent) => path === parent || path.startsWith(`${parent}/`),
    );
}

export function kindOfPath(path: string): MeasuredWork | null {
    if (isUnder(path, SKIPPED_PATHS)) {
        return null;
    }
    if (isUnder(path, MACHINE_PATHS)) {
        return MeasuredWork.Machines;
    }
    return isUnder(path, DASHBOARD_PATHS)
        ? MeasuredWork.Dashboard
        : MeasuredWork.Page;
}

interface Profiling {
    readonly start: (periodMilliseconds: number) => Promise<void>;
    readonly stop: () => Promise<Profile>;
}

interface WatcherParts {
    readonly chance?: () => number;
    readonly now?: () => number;
    readonly profiler?: Profiling;
    readonly read: () => Promise<Measuring | null>;
    readonly stop: () => Promise<unknown>;
    readonly store: Pick<MeasurementStore, 'add' | 'isFull'>;
}

export type EndPiece = () => Promise<void>;

export class WorkWatcher {
    readonly #chance: () => number;
    readonly #now: () => number;
    readonly #parts: WatcherParts;
    readonly #profiler: Profiling;
    #isBusy = false;
    #isFailing = false;
    #measuring: Measuring | null = null;

    constructor(parts: WatcherParts) {
        this.#parts = parts;
        this.#chance = parts.chance ?? Math.random;
        this.#now = parts.now ?? Date.now;
        this.#profiler = parts.profiler ?? new PieceProfiler();
    }

    async look(): Promise<void> {
        try {
            this.#measuring = await this.#parts.read();
            this.#isFailing = false;
        } catch {
            this.#fail();
        }
    }

    begin(kind: MeasuredWork, address: string): EndPiece | null {
        const measuring = this.#measuring;
        if (
            measuring === null ||
            this.#isBusy ||
            Date.parse(measuring.endsAt) <= this.#now() ||
            (measuring.kind !== null && measuring.kind !== kind) ||
            this.#chance() * 100 >= measuring.sharePercent
        ) {
            return null;
        }
        this.#isBusy = true;
        const startedAt = this.#now();
        const usedBefore = process.cpuUsage();
        const started = this.#profiler.start(measuring.periodMilliseconds);
        const timer = setTimeout(() => void end(), LONGEST_PIECE);
        timer.unref();
        started.catch(() => undefined);
        let hasEnded = false;
        const end = async (): Promise<void> => {
            if (hasEnded) {
                return;
            }
            hasEnded = true;
            clearTimeout(timer);
            const milliseconds = this.#now() - startedAt;
            const { system, user } = process.cpuUsage(usedBefore);
            try {
                await started;
                const profile = await this.#profiler.stop();
                this.#isBusy = false;
                await this.#keep(measuring, {
                    address,
                    kind,
                    milliseconds,
                    processorMilliseconds: (system + user) / 1000,
                    profile,
                });
            } catch {
                this.#fail();
            } finally {
                this.#isBusy = false;
            }
        };
        return end;
    }

    async #keep(measuring: Measuring, piece: Piece): Promise<void> {
        if (piece.milliseconds < (measuring.slowerThanMilliseconds ?? 0)) {
            return;
        }
        if (await this.#parts.store.isFull()) {
            this.#measuring = null;
            await this.#parts.stop();
            return;
        }
        await this.#parts.store.add(measuring.name, {
            ...piece,
            profile: separateWaiting(
                piece.profile,
                measuring.periodMilliseconds,
                measuring.clock,
            ),
        });
    }

    #fail(): void {
        this.#measuring = null;
        if (!this.#isFailing) {
            console.error('Measuring slow pages does not work; trying again');
        }
        this.#isFailing = true;
    }
}

const requestSchema = z.object({
    request: z.custom<IncomingMessage>(
        (value) => typeof value === 'object' && value !== null,
    ),
    response: z.custom<ServerResponse>(
        (value) => typeof value === 'object' && value !== null,
    ),
});

function watchRequest(watcher: WorkWatcher, message: unknown): void {
    try {
        const { request, response } = requestSchema.parse(message);
        const [path = '/'] = (request.url ?? '/').split('?');
        const kind = kindOfPath(path);
        const end =
            kind &&
            watcher.begin(
                kind,
                `${request.method ?? 'GET'} ${cleanAddress(path)}`,
            );
        if (end) {
            response.once('close', () => void end());
        }
    } catch {
        return;
    }
}

let current: WorkWatcher | null = null;

export async function measureJob<T>(
    job: string,
    work: () => Promise<T>,
): Promise<T> {
    const end = current?.begin(MeasuredWork.Job, job) ?? null;
    try {
        return await work();
    } finally {
        void end?.();
    }
}

export async function followMeasuring(place: MeasuringPlace): Promise<void> {
    const watcher = new WorkWatcher({
        read: () => readNow(place.redis),
        stop: () => stopMeasuring(place),
        store: new MeasurementStore(place.folder),
    });
    current = watcher;
    subscribe('http.server.request.start', (message) =>
        watchRequest(watcher, message),
    );
    const look = async (): Promise<void> => {
        await watcher.look();
        setTimeout(() => void look(), TIME_BETWEEN_LOOKS).unref();
    };
    await look();
}
