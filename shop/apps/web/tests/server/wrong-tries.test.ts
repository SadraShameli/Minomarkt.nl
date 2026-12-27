import { LimitName } from '@minomarkt/shared/limits';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startTry } from '~/server/wrong-tries';

const kept = new Map<string, number>();
const connect = vi.fn();
const { RedisClient } = Bun;

class PretendRedis {
    public readonly connect = connect;
    public readonly close = vi.fn();

    public send(_: string, [key = '']: string[]): Promise<void> {
        kept.set(key, kept.get(key) ?? 0);
        return Promise.resolve();
    }

    public incr(key: string): Promise<number> {
        return this.add(key, 1);
    }

    public decr(key: string): Promise<number> {
        return this.add(key, -1);
    }

    public del(key: string): Promise<number> {
        return Promise.resolve(Number(kept.delete(key)));
    }

    public ttl(): Promise<number> {
        return Promise.resolve(420);
    }

    private add(key: string, step: number): Promise<number> {
        const count = (kept.get(key) ?? 0) + step;
        kept.set(key, count);
        return Promise.resolve(count);
    }
}

vi.mock('~/environment', () => ({
    environment: {
        PAYLOAD_SECRET: 'invented-secret-of-this-test-only',
        REDIS_URL: 'redis://example.test:6379',
    },
}));

const tryOnce = (visitor = '192.0.2.1') =>
    startTry(LimitName.PagePassword, visitor);

beforeEach(() => {
    kept.clear();
    connect.mockReset();
    Object.assign(Bun, { RedisClient: PretendRedis });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    Object.assign(Bun, { RedisClient });
    vi.restoreAllMocks();
});

it('lets ten wrong tries through and then gives the time to wait', async () => {
    for (let count = 0; count < 10; count += 1) {
        expect((await tryOnce()).waitSeconds).toBe(0);
    }
    expect((await tryOnce()).waitSeconds).toBe(420);
    expect((await tryOnce('192.0.2.2')).waitSeconds).toBe(0);
});

it('does not count a try that is given back', async () => {
    for (let count = 0; count < 20; count += 1) {
        const { giveBack, waitSeconds } = await tryOnce();
        expect(waitSeconds).toBe(0);
        await giveBack();
    }
});

it('leaves no counter without an end when the time ran out meanwhile', async () => {
    const { giveBack } = await tryOnce();
    kept.clear();
    await giveBack();
    expect(kept.size).toBe(0);
});

it('keeps no address of a visitor', async () => {
    await tryOnce();
    expect([...kept.keys()].join(',')).not.toContain('192.0.2.1');
});

it('refuses without the counter', async () => {
    connect.mockRejectedValue(new Error('No Redis'));
    expect((await tryOnce()).waitSeconds).toBe(60);
});
