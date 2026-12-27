import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { PointsSettings } from '@minomarkt/shared/settings/points';
import { PartCheck, ShopPart } from '@minomarkt/shared/shapes/shop-check';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { DepositMode } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LEDGER_MODULE } from '../../../src/modules/ledger/index.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { PRINTING_MODULE } from '../../../src/modules/printing/index.ts';
import { SYSTEM_MODULE } from '../../../src/modules/system/index.ts';
import { TELEGRAM_MODULE } from '../../../src/modules/telegram/index.ts';
import {
    readShopState,
    REDIS_MEMORY_BYTES,
} from '../../../src/workflows/running/read-shop-state.ts';

const mocks = vi.hoisted(() => ({
    askMonitor: vi.fn(),
    get: vi.fn(),
    readMemoryShares: vi.fn(),
    readRedisMemory: vi.fn(),
    readBackupState: vi.fn(),
    readKey: vi.fn(),
    readMenu: vi.fn(),
    readMethods: vi.fn(),
    statfs: vi.fn(),
}));

vi.mock('@minomarkt/observing/memory', () => ({
    readMemoryShares: mocks.readMemoryShares,
    readRedisMemory: mocks.readRedisMemory,
}));
vi.mock('node:fs/promises', () => ({ statfs: mocks.statfs }));
vi.mock('../../../src/lib/jobs/run-job.ts', () => ({
    loadJobs: async () => [{ config: { name: 'messages' } }],
}));
vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: (work: (redis: unknown) => unknown) =>
        work({ get: mocks.get, ping: async () => 'PONG' }),
}));
vi.mock('../../../src/modules/mollie/client.ts', () => ({
    MollieResult: { Done: 'done' },
    readMethods: mocks.readMethods,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey: mocks.readKey,
    readSettings: async (group: string) =>
        group === SettingGroup.Points
            ? PointsSettings.parse({})
            : { depositMode: DepositMode.Off },
}));
vi.mock('../../../src/workflows/menu/read-menu.ts', () => ({
    readMenu: mocks.readMenu,
}));
vi.mock('../../../src/workflows/running/read-backup-state.ts', () => ({
    askMonitor: mocks.askMonitor,
    readBackupState: mocks.readBackupState,
}));

const REDIS_SETTINGS = resolve(
    import.meta.dirname,
    '../../../../../infra/redis/redis.conf',
);
const NOW = new Date('2027-01-09T12:00:00.000Z');
const good = { good: true, lastGoodAt: null };

function before(minutes: number): Date {
    return new Date(NOW.getTime() - minutes * 60_000);
}

function run(minutes: number, complete: boolean) {
    const moment = before(minutes);
    return { complete, finished_at: moment, job: 'messages', started_at: moment };
}

const lists = {
    listMessages: vi.fn(),
    listOrderRecords: vi.fn(),
    listOrders: vi.fn(),
    listPrintJobs: vi.fn(),
    listTelegramCards: vi.fn(),
};
const lastJobRuns = vi.fn();
const raw = vi.fn();

const services: Readonly<Record<string, unknown>> = {
    [ContainerRegistrationKeys.LOGGER]: { error: vi.fn() },
    [ContainerRegistrationKeys.PG_CONNECTION]: { raw },
    [LEDGER_MODULE]: { readRates: async () => ({ high: 2100, low: 900 }) },
    [Modules.ORDER]: lists,
    [ORDERS_MODULE]: lists,
    [PRINTING_MODULE]: lists,
    [SYSTEM_MODULE]: { ...lists, lastJobRuns },
    [TELEGRAM_MODULE]: lists,
};
const scope = {
    resolve: (name: string) => services[name],
} as unknown as MedusaContainer;

async function readPart(part: ShopPart) {
    return (await readShopState(scope)).parts[part];
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: NOW });
    vi.stubEnv('SHOP_MODE', 'live');
    for (const list of Object.values(lists)) {
        list.mockResolvedValue([]);
    }
    lastJobRuns.mockResolvedValue([run(1, true)]);
    raw.mockResolvedValue({});
    mocks.askMonitor.mockResolvedValue([{ share: '0.5' }]);
    mocks.readMemoryShares.mockResolvedValue([0.4]);
    mocks.readRedisMemory.mockResolvedValue(1);
    mocks.get.mockResolvedValue('{}');
    mocks.readBackupState.mockResolvedValue({
        changes: good,
        copies: {
            copy: good,
            day: '2027-01-09',
            photos: good,
            restoreTest: good,
        },
    });
    mocks.readKey.mockResolvedValue({ ok: true, value: 'invented' });
    mocks.readMenu.mockResolvedValue({
        dishes: [{ id: 'dish', priceCents: 1295 }],
    });
    mocks.readMethods.mockResolvedValue({ result: 'done', value: [{}] });
    mocks.statfs.mockResolvedValue({ bavail: 50, blocks: 100 });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('the state of the shop', () => {
    it('is good when every part is good', async () => {
        const { parts, shop } = await readShopState(scope);
        expect(shop).toBe(PartCheck.Good);
        expect(Object.keys(parts).sort()).toEqual(
            Object.values(ShopPart).sort(),
        );
    });

    it('looks at nothing but the parts that are asked', async () => {
        lists.listPrintJobs.mockResolvedValue([{ id: 'uncertain' }]);
        expect(await readShopState(scope, [ShopPart.Orders])).toEqual({
            parts: { orders: PartCheck.Good },
            shop: PartCheck.Good,
        });
        expect(mocks.readMenu).not.toHaveBeenCalled();
        expect(mocks.readMethods).not.toHaveBeenCalled();
        const prints = await readShopState(scope, [ShopPart.Prints]);
        expect(prints.shop).toBe(PartCheck.NotGood);
    });

    it('holds only names of parts and good or not good', async () => {
        const answer = JSON.stringify(await readShopState(scope));
        expect(answer).not.toMatch(/\d/);
    });

    it('does not wait for a slow part', async () => {
        raw.mockReturnValue(new Promise(() => {}));
        const reading = readShopState(scope);
        await vi.advanceTimersByTimeAsync(5000);
        const { parts, shop } = await reading;
        expect(shop).toBe(PartCheck.NotGood);
        expect(parts).toMatchObject({
            database: PartCheck.NotGood,
            menu: PartCheck.Good,
        });
    });

    it('has no copies on the own computer', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await readPart(ShopPart.Copies)).toBeUndefined();
    });

    it('asks Mollie again only after 60 seconds', async () => {
        vi.setSystemTime(before(-60));
        await readShopState(scope);
        await readShopState(scope);
        expect(mocks.readMethods).toHaveBeenCalledOnce();
        vi.setSystemTime(before(-61));
        mocks.readMethods.mockResolvedValue({ result: 'no_answer' });
        expect(await readPart(ShopPart.Mollie)).toBe(PartCheck.NotGood);
    });
});

describe('orders that staff must know', () => {
    beforeEach(() => {
        lists.listOrderRecords.mockResolvedValue([{ order_id: 'order_1' }]);
        lists.listOrders.mockResolvedValue([{ id: 'order_1', metadata: null }]);
    });

    it('are asked for after 2 minutes', async () => {
        expect(await readPart(ShopPart.Orders)).toBe(PartCheck.NotGood);
        expect(lists.listOrderRecords).toHaveBeenCalledWith(
            { received_at: { $gte: before(24 * 60), $lt: before(2) } },
            expect.anything(),
        );
    });

    it('are told by mail or by a card in Telegram', async () => {
        lists.listMessages.mockImplementation(async ({ kind }) =>
            kind ? [{ subject: 'order:order_1' }] : [],
        );
        expect(await readPart(ShopPart.Orders)).toBe(PartCheck.Good);
        lists.listMessages.mockResolvedValue([]);
        lists.listTelegramCards.mockResolvedValue([{ order_id: 'order_1' }]);
        expect(await readPart(ShopPart.Orders)).toBe(PartCheck.Good);
    });

    it('do not count when they came from the old shop', async () => {
        lists.listOrders.mockResolvedValue([
            { id: 'order_1', metadata: { old_id: 12 } },
        ]);
        expect(await readPart(ShopPart.Orders)).toBe(PartCheck.Good);
    });
});

describe('what keeps failing', () => {
    it.each([
        ['one failed turn after a good one', [run(6, true), run(1, false)], true],
        ['no good turn for 15 minutes', [run(16, true), run(1, false)], false],
        ['a failure that is over', [run(1, true), run(6, false)], true],
        ['a job that never went well', [run(1, false)], false],
    ])('sees %s', async (_name, runs, isGood) => {
        lastJobRuns.mockResolvedValue(runs);
        expect(await readPart(ShopPart.Jobs)).toBe(
            isGood ? PartCheck.Good : PartCheck.NotGood,
        );
    });

    it.each([
        [ShopPart.Messages, lists.listMessages],
        [ShopPart.Prints, lists.listPrintJobs],
    ])('sees waiting %s', async (part, list) => {
        list.mockResolvedValue([{ id: 'invented' }]);
        expect(await readPart(part)).toBe(PartCheck.NotGood);
    });

    it.each([
        ['missing', { channel: { $ne: MessageChannel.Sms } }],
        ['unreadable', {}],
    ])('with a key of Bird that is %s', async (reason, more) => {
        mocks.readKey.mockResolvedValue({ ok: false, reason });
        await readPart(ShopPart.Messages);
        const [asked] = lists.listMessages.mock.calls.at(-1) ?? [];
        expect(asked).toEqual({
            $or: expect.any(Array),
            state: expect.any(Array),
            ...more,
        });
    });

    it('sees a worker without a note, a full disk and an old check', async () => {
        mocks.get.mockResolvedValue(null);
        mocks.statfs.mockResolvedValue({ bavail: 20, blocks: 100 });
        mocks.readBackupState.mockResolvedValue({
            changes: good,
            copies: {
                copy: good,
                day: '2027-01-07',
                photos: good,
                restoreTest: good,
            },
        });
        expect((await readShopState(scope)).parts).toMatchObject({
            copies: PartCheck.NotGood,
            disk: PartCheck.NotGood,
            worker: PartCheck.NotGood,
        });
    });
});

describe('the memory', () => {
    it.each([
        ['a program', () => mocks.readMemoryShares.mockResolvedValue([0.9])],
        [
            'PostgreSQL',
            () => mocks.askMonitor.mockResolvedValue([{ share: '0.95' }]),
        ],
        [
            'Redis',
            () => mocks.readRedisMemory.mockResolvedValue(REDIS_MEMORY_BYTES),
        ],
    ])('is not good when %s has almost reached its limit', async (_, fill) => {
        expect(await readPart(ShopPart.Memory)).toBe(PartCheck.Good);
        fill();
        expect(await readPart(ShopPart.Memory)).toBe(PartCheck.NotGood);
    });

    it('compares Redis with its own limit', () => {
        const settings = readFileSync(REDIS_SETTINGS, 'utf8');
        const megabytes = /^maxmemory (\d+)mb$/m.exec(settings)?.[1];
        expect(REDIS_MEMORY_BYTES).toBe(Number(megabytes) * 1024 ** 2);
    });
});
