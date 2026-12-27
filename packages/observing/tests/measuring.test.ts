import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { MeasuredWork } from '@minomarkt/shared/shapes/report';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type Mock,
    vi,
} from 'vitest';

import {
    MeasurementStore,
    Measuring,
    newName,
} from '../src/measurement-store.ts';
import {
    kindOfPath,
    measureJob,
    measurementFile,
    MeasuringWishes,
    readMeasurements,
    readPieces,
    removeMeasurement,
    removeOldMeasurements,
    startMeasuring,
    stopMeasuring,
    WorkWatcher,
} from '../src/measuring.ts';
import type { Profile } from '../src/profile.ts';

const { redis } = vi.hoisted(() => ({
    redis: { ends: 0, now: (): number => 0, value: null as string | null },
}));

vi.mock('../src/redis.ts', () => ({
    withRedis: (_: string, work: (client: unknown) => unknown) =>
        Promise.resolve(
            work({
                del: async () => {
                    redis.value = null;
                },
                get: async () =>
                    redis.now() < redis.ends ? redis.value : null,
                set: async (
                    _key: string,
                    value: string,
                    _unit: string,
                    milliseconds: number,
                ) => {
                    redis.value = value;
                    redis.ends = redis.now() + milliseconds;
                },
            }),
        ),
}));

const START = new Date('2026-12-26T21:00:00Z');
const MINUTE = 60_000;
const PROFILE: Profile = {
    endTime: 0,
    nodes: [
        {
            callFrame: {
                columnNumber: 0,
                functionName: '(root)',
                lineNumber: 0,
                scriptId: '0',
                url: '',
            },
            children: [],
            hitCount: 1,
            id: 1,
        },
    ],
    samples: [1],
    startTime: 0,
    timeDeltas: [2000],
};

let folder: string;
let chance: number;
let profiler: {
    start: Mock<() => Promise<void>>;
    stop: Mock<() => Promise<Profile>>;
};

const place = () => ({ folder, redis: 'redis://invented' });

async function watch(): Promise<WorkWatcher> {
    const watcher = new WorkWatcher({
        chance: () => chance,
        profiler: {
            start: () => profiler.start(),
            stop: () => profiler.stop(),
        },
        read: async () =>
            redis.value && redis.now() < redis.ends
                ? Measuring.parse(JSON.parse(redis.value))
                : null,
        stop: () => stopMeasuring(place()),
        store: new MeasurementStore(folder),
    });
    await watcher.look();
    return watcher;
}

async function countFiles(): Promise<number> {
    return (await readMeasurements(place())).all[0]?.files ?? 0;
}

beforeEach(async () => {
    vi.useFakeTimers({
        now: START,
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
    });
    redis.now = Date.now;
    redis.value = null;
    folder = await mkdtemp(path.join(tmpdir(), 'shop-measuring-'));
    chance = 0;
    profiler = {
        start: vi.fn(() => Promise.resolve()),
        stop: vi.fn(() => Promise.resolve(PROFILE)),
    };
});

afterEach(async () => {
    vi.useRealTimers();
    await rm(folder, { recursive: true });
});

describe('switching on and off', () => {
    it('takes 15 minutes and 2% without wishes', async () => {
        const measurement = await startMeasuring(place());
        expect(measurement).toMatchObject({
            endsAt: '2026-12-26T21:15:00.000Z',
            files: 0,
            kind: null,
            sharePercent: 2,
        });
    });

    it.each([
        { minutes: 1441 },
        { minutes: 0 },
        { sharePercent: 0 },
        { sharePercent: 101 },
        { periodMilliseconds: 101 },
    ])('refuses %j', (wishes) => {
        expect(MeasuringWishes.safeParse(wishes).success).toBe(false);
    });

    it('stops earlier and keeps what was measured', async () => {
        await startMeasuring(place());
        vi.setSystemTime(START.getTime() + 5 * MINUTE);
        expect(await stopMeasuring(place())).toBe(true);
        expect(await stopMeasuring(place())).toBe(false);
        const { all, running } = await readMeasurements(place());
        expect(running).toBeNull();
        expect(all[0]?.endsAt).toBe('2026-12-26T21:05:00.000Z');
    });

    it('is off after its end, also for a program that just started', async () => {
        await startMeasuring(place());
        const running = await watch();
        vi.setSystemTime(START.getTime() + 15 * MINUTE);
        expect(running.begin(MeasuredWork.Page, 'GET /')).toBeNull();
        const restarted = await watch();
        expect(restarted.begin(MeasuredWork.Page, 'GET /')).toBeNull();
    });
});

describe('what is measured', () => {
    it('is written with its address', async () => {
        const { name } = await startMeasuring(place());
        const watcher = await watch();
        await watcher.begin(MeasuredWork.Page, 'GET /product/*/')?.();
        const pieces = await readPieces(place(), name);
        expect(pieces).toHaveLength(1);
        expect(pieces?.[0]?.address).toBe('GET /product/*/');
        expect(await readPieces(place(), name, '/cart')).toEqual([]);
        const nodes: unknown = expect.any(Array);
        expect(
            JSON.parse((await measurementFile(place(), name)) ?? '{}'),
        ).toMatchObject({ nodes, samples: [2] });
    });

    it('is only the chosen share and kind', async () => {
        await startMeasuring(place(), {
            kind: MeasuredWork.Job,
            sharePercent: 10,
        });
        const watcher = await watch();
        expect(watcher.begin(MeasuredWork.Page, 'GET /')).toBeNull();
        chance = 0.1;
        expect(watcher.begin(MeasuredWork.Job, 'messages')).toBeNull();
        chance = 0.09;
        expect(watcher.begin(MeasuredWork.Job, 'messages')).not.toBeNull();
    });

    it('is only what was slower than wished', async () => {
        await startMeasuring(place(), { slowerThanMilliseconds: 500 });
        const watcher = await watch();
        for (const milliseconds of [499, 500]) {
            const end = watcher.begin(MeasuredWork.Page, 'GET /');
            vi.setSystemTime(Date.now() + milliseconds);
            await end?.();
        }
        expect(await countFiles()).toBe(1);
    });

    it('is one request at a time', async () => {
        await startMeasuring(place());
        const watcher = await watch();
        const end = watcher.begin(MeasuredWork.Page, 'GET /');
        expect(watcher.begin(MeasuredWork.Page, 'GET /cart/')).toBeNull();
        await end?.();
        await end?.();
        expect(profiler.stop).toHaveBeenCalledTimes(1);
        expect(watcher.begin(MeasuredWork.Page, 'GET /cart/')).not.toBeNull();
    });

    it('stops by itself at 500 files', async () => {
        const { name } = await startMeasuring(place());
        await Promise.all(
            Array.from({ length: 500 }, (_, number) =>
                writeFile(path.join(folder, name, `${number}.piece.gz`), ''),
            ),
        );
        const watcher = await watch();
        await watcher.begin(MeasuredWork.Page, 'GET /')?.();
        expect(redis.value).toBeNull();
        expect(await countFiles()).toBe(500);
        expect(watcher.begin(MeasuredWork.Page, 'GET /')).toBeNull();
    });
});

describe('an error in measuring', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockReturnValue(undefined);
    });

    it('never reaches the visitor', async () => {
        await startMeasuring(place());
        const watcher = await watch();
        profiler.start.mockRejectedValue(new Error('invented'));
        const end = watcher.begin(MeasuredWork.Page, 'GET /');
        await expect(end?.()).resolves.toBeUndefined();
        expect(watcher.begin(MeasuredWork.Page, 'GET /')).toBeNull();
    });

    it('leaves the result and the fault of a job as they are', async () => {
        await expect(measureJob('a', () => Promise.resolve(1))).resolves.toBe(
            1,
        );
        await expect(
            measureJob('a', () => Promise.reject(new Error('own fault'))),
        ).rejects.toThrow('own fault');
    });
});

describe('removing', () => {
    it('takes one measurement away and stops it', async () => {
        const { name } = await startMeasuring(place());
        expect(await removeMeasurement(place(), name)).toBe(true);
        expect(redis.value).toBeNull();
        expect(await readdir(folder)).toEqual([]);
    });

    it.each(['', '..', '../other', '/etc'])(
        'never touches "%s"',
        async (name) => {
            expect(await removeMeasurement(place(), name)).toBe(false);
            expect(await measurementFile(place(), name)).toBeNull();
        },
    );

    it('takes away what is older than 14 days', async () => {
        const daysAgo = (days: number) =>
            newName(new Date(START.getTime() - days * 24 * 60 * MINUTE));
        const [kept, old] = [daysAgo(13), daysAgo(15)];
        await mkdir(path.join(folder, kept));
        await mkdir(path.join(folder, old));
        expect(await removeOldMeasurements(place(), START)).toBe(1);
        expect(await readdir(folder)).toEqual([kept]);
    });
});

it.each([
    ['/product/soep/', MeasuredWork.Page],
    ['/app/orders', MeasuredWork.Dashboard],
    ['/admin/shop/me', MeasuredWork.Dashboard],
    ['/store/shop/menu', MeasuredWork.Machines],
    ['/wp-json/mollie/v1/webhook', MeasuredWork.Machines],
    ['/monitoring', MeasuredWork.Machines],
    ['/health', null],
    ['/_next/static/a.js', null],
])('%s is of the kind %s', (address, kind) => {
    expect(kindOfPath(address)).toBe(kind);
});
