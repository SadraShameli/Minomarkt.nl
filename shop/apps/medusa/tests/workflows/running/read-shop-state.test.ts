import type { Logger, MedusaContainer } from '@medusajs/framework/types';
import { ShopPart } from '@minomarkt/observing/shop-state';
import { JobState } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    areJobsGood,
    inTime,
    isDiskGood,
    readShopState,
    REDIS_MEMORY_BYTES,
} from '../../../src/workflows/running/read-shop-state.ts';
import {
    describeApplications,
    Place,
    Program,
} from '../../../../../infra/release/applications.ts';

const NOW = new Date('2027-01-09T17:00:00.000Z');
const MINUTE = 60_000;
const ORDER = 'order_invented';

const shop = vi.hoisted(() => ({
    cards: [] as string[],
    copies: { changes: { good: true }, copies: null as unknown },
    mails: [] as string[],
    menu: { dishes: [{}] as unknown[] },
    orders: [] as { order_id: string; received_at: Date }[],
    postgresShare: '0.5',
    prints: [] as { state: string; updated_at: Date }[],
    redisBytes: 1,
    shares: [0.4] as number[],
    worker: '{"commit":"0123abc"}' as string | null,
}));
const readPaymentMethods = vi.hoisted(() => vi.fn());

vi.mock('@minomarkt/observing/memory', () => ({
    readMemoryShares: async () => shop.shares,
    readRedisMemory: async () => shop.redisBytes,
}));
vi.mock('@minomarkt/observing/stores', () => ({
    askStores: async () => ({ database: true, redis: true }),
}));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({}),
}));
vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: (work: (redis: unknown) => unknown) =>
        work({ get: async () => shop.worker }),
}));
vi.mock('../../../src/lib/redis', () => ({ withRedis: vi.fn() }));
vi.mock('../../../src/modules/mollie/client.ts', () => ({
    MollieResult: { Done: 'done' },
    readPaymentMethods,
}));
vi.mock('../../../src/modules/orders/index.ts', () => ({
    ORDERS_MODULE: 'orders',
}));
vi.mock('../../../src/modules/printing/index.ts', () => ({
    PRINTING_MODULE: 'printing',
}));
vi.mock('../../../src/modules/system/index.ts', () => ({
    SYSTEM_MODULE: 'system',
}));
vi.mock('../../../src/modules/telegram/index.ts', () => ({
    TELEGRAM_MODULE: 'telegram',
}));
vi.mock('../../../src/workflows/cart/read-cart.ts', () => ({
    readTodayPrices: async (_: unknown, _region: unknown, [id]: string[]) =>
        new Map([[id, { cents: 1000 }]]),
}));
vi.mock('../../../src/workflows/menu/read-menu.ts', () => ({
    readMenu: async () => shop.menu,
}));
vi.mock('../../../src/workflows/messages/message-overview.ts', () => ({
    readJobs: async () => [],
}));
vi.mock('../../../src/workflows/messages/person-message.ts', () => ({
    subjectText: ({ id }: { id: string }) => `order:${id}`,
    SubjectType: { Order: 'order' },
}));
vi.mock('../../../src/workflows/running/read-backup-state.ts', () => ({
    askMonitor: async () => [{ share: shop.postgresShare }],
    readBackupState: async () => shop.copies,
}));

const logger = { error: vi.fn() };

interface Between {
    readonly $gte?: Date;
    readonly $lt?: Date;
}

function lies(moment: Date, { $gte, $lt }: Between): boolean {
    return (!$gte || moment >= $gte) && (!$lt || moment < $lt);
}

const services: Readonly<Record<string, unknown>> = {
    logger,
    orders: {
        listOrderRecords: async ({ received_at }: { received_at: Between }) =>
            shop.orders.filter((order) =>
                lies(order.received_at, received_at),
            ),
    },
    printing: {
        listPrintJobs: async (wanted: {
            state: string[];
            updated_at: Between;
        }) =>
            shop.prints.filter(
                ({ state, updated_at }) =>
                    wanted.state.includes(state) &&
                    lies(updated_at, wanted.updated_at),
            ),
    },
    query: {
        graph: async () => ({ data: [{ currency_code: 'eur', id: 'one' }] }),
    },
    system: {
        listMessages: async ({ subject }: { subject?: string[] }) =>
            subject
                ? shop.mails.map((id) => ({ subject: `order:${id}` }))
                : [],
    },
    telegram: {
        listTelegramCards: async () =>
            shop.cards.map((order_id) => ({ order_id })),
    },
};

const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

function minutesAgo(minutes: number): Date {
    return new Date(NOW.getTime() - minutes * MINUTE);
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    vi.stubEnv('SHOP_COMMIT', '0123abc');
    logger.error.mockReset();
    readPaymentMethods.mockReset().mockResolvedValue({
        result: 'done',
        value: 2,
    });
    Object.assign(shop, {
        cards: [],
        copies: { changes: { good: true }, copies: null },
        mails: [],
        menu: { dishes: [{}] },
        orders: [],
        postgresShare: '0.5',
        prints: [],
        redisBytes: 1,
        shares: [0.4],
        worker: '{"commit":"0123abc"}',
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('an order', () => {
    it('is not good when staff were not told within 2 minutes', async () => {
        shop.orders = [{ order_id: ORDER, received_at: minutesAgo(1) }];
        expect((await readShopState(scope)).orders_told).toBe(true);
        shop.orders = [{ order_id: ORDER, received_at: minutesAgo(3) }];
        expect((await readShopState(scope)).orders_told).toBe(false);
    });

    it.each(['cards', 'mails'] as const)(
        'is good when one of the %s left',
        async (way) => {
            shop.orders = [{ order_id: ORDER, received_at: minutesAgo(3) }];
            shop[way] = [ORDER];
            expect((await readShopState(scope)).orders_told).toBe(true);
        },
    );
});

describe('the other parts', () => {
    it('see a worker that is away or runs another commit', async () => {
        shop.worker = null;
        expect((await readShopState(scope)).worker).toBe(false);
        shop.worker = '{"commit":"other"}';
        expect((await readShopState(scope)).worker).toBe(false);
    });

    it('see an empty menu', async () => {
        shop.menu = { dishes: [] };
        expect((await readShopState(scope)).menu).toBe(false);
    });

    it('see a print that waits 5 minutes, or is uncertain', async () => {
        shop.prints = [{ state: JobState.Queued, updated_at: minutesAgo(4) }];
        expect((await readShopState(scope)).prints).toBe(true);
        shop.prints = [{ state: JobState.Queued, updated_at: minutesAgo(6) }];
        expect((await readShopState(scope)).prints).toBe(false);
        shop.prints = [
            { state: JobState.Uncertain, updated_at: minutesAgo(1) },
        ];
        expect((await readShopState(scope)).prints).toBe(false);
    });

    it('see a copy that is too old', async () => {
        shop.copies = {
            changes: { good: true },
            copies: {
                copy: { good: false },
                photos: { good: true },
                restoreTest: { good: true },
            },
        };
        expect((await readShopState(scope)).copies).toBe(false);
    });

    it.each([
        ['a program', () => (shop.shares = [0.4, 0.9])],
        ['PostgreSQL', () => (shop.postgresShare = '0.95')],
        ['Redis', () => (shop.redisBytes = REDIS_MEMORY_BYTES)],
    ])('see that %s is almost out of memory', async (_, fill) => {
        expect((await readShopState(scope)).memory).toBe(true);
        fill();
        expect((await readShopState(scope)).memory).toBe(false);
    });

    it('ask Mollie once in 60 seconds', async () => {
        vi.setSystemTime(NOW.getTime() + 10 * MINUTE);
        await readShopState(scope);
        vi.setSystemTime(Date.now() + 59_000);
        await readShopState(scope);
        expect(readPaymentMethods).toHaveBeenCalledTimes(1);
        readPaymentMethods.mockResolvedValue({ result: 'no_answer' });
        vi.setSystemTime(Date.now() + 1_000);
        expect((await readShopState(scope)).mollie).toBe(false);
    });

    it('hold only good or not good', async () => {
        const state = await readShopState(scope);
        expect(Object.keys(state).toSorted()).toEqual(
            Object.values(ShopPart).toSorted(),
        );
        expect(Object.values(state).every((good) => good === true)).toBe(true);
    });
});

it('stops waiting for one slow part after 5 seconds', async () => {
    vi.useFakeTimers();
    const looking = inTime(
        logger as unknown as Logger,
        'mollie',
        () => new Promise(() => undefined),
    );
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await looking).toBe(false);
});

it('finds a disk full at 80%', () => {
    expect(isDiskGood(100, 21)).toBe(true);
    expect(isDiskGood(100, 20)).toBe(false);
});

it('knows the memory limit that Redis has in Dokploy', () => {
    const redis = describeApplications(Place.Live).find(
        ({ program }) => program === Program.Redis,
    );
    expect(REDIS_MEMORY_BYTES).toBe(redis?.memoryBytes);
});

describe('jobs', () => {
    const run = (minutes: number, complete: boolean, isFinished = true) => ({
        complete,
        error: null,
        finished_at: isFinished ? minutesAgo(minutes) : null,
        result: null,
        started_at: minutesAgo(minutes),
        turn: 'invented',
    });
    const job = (
        lastRun: ReturnType<typeof run> | null,
        lastGoodRun: ReturnType<typeof run> | null,
    ) => [{ lastGoodRun, lastRun, name: 'invented', times: '* * * * *' }];

    it.each([
        ['never ran', job(null, null), true],
        ['ran well', job(run(1, true), run(1, true)), true],
        ['is running', job(run(1, false, false), null), true],
        ['failed once', job(run(1, false), run(6, true)), true],
        ['keeps failing', job(run(1, false), run(16, true)), false],
        ['never succeeded', job(run(1, false), null), false],
    ])('a job that %s', (_, jobs, good) => {
        expect(areJobsGood(jobs, NOW)).toBe(good);
    });
});
