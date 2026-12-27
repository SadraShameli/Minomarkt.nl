import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { redis, rows } from '@minomarkt/tests/stubs/limit-redis';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startTry } from '~/server/wrong-tries';

const { captureRepeated } = vi.hoisted(() => ({ captureRepeated: vi.fn() }));

vi.mock('@minomarkt/observability/logger', () => ({ captureRepeated }));
vi.mock(
    '@minomarkt/observability/redis',
    () => import('@minomarkt/tests/stubs/limit-redis'),
);
vi.mock('~/environment', () => ({
    environment: {
        PAYLOAD_SECRET: 'invented-secret-of-this-test-only',
        REDIS_URL: 'redis://example.test:6379',
    },
}));

const { number, seconds } = LIMITS[LimitName.PagePassword];

const tryOnce = (visitor = '192.0.2.1') =>
    startTry(LimitName.PagePassword, visitor);

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    rows.clear();
    redis.isReady = true;
    captureRepeated.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('lets ten wrong tries through and then gives the time to wait', async () => {
    expect([number, seconds]).toEqual([10, 900]);
    for (let count = 0; count < number; count += 1) {
        expect((await tryOnce()).waitSeconds).toBe(0);
    }
    vi.advanceTimersByTime(480_000);
    expect((await tryOnce()).waitSeconds).toBe(420);
    expect((await tryOnce('192.0.2.2')).waitSeconds).toBe(0);
});

it('counts all addresses of one IPv6 network as one visitor', async () => {
    for (let count = 0; count < number; count += 1) {
        await tryOnce(`2001:db8:1:${count}::1`);
    }
    expect((await tryOnce('2001:db8:1:ffff::1')).waitSeconds).toBe(seconds);
    expect((await tryOnce('2001:db8:2::1')).waitSeconds).toBe(0);
});

it('does not count a try that is given back', async () => {
    for (let count = 0; count < 2 * number; count += 1) {
        const { giveBack, waitSeconds } = await tryOnce();
        expect(waitSeconds).toBe(0);
        await giveBack();
    }
});

it('makes no counter when the time ran out meanwhile', async () => {
    const { giveBack } = await tryOnce();
    rows.clear();
    await giveBack();
    expect(rows.size).toBe(0);
});

it('counts under the same key as before, without the visitor', async () => {
    await tryOnce();
    expect([...rows.keys()]).toEqual([
        expect.stringMatching(/^site-limit:page_password:[\da-f]{64}$/),
    ]);
});

it('refuses without the counter', async () => {
    redis.isReady = false;
    expect((await tryOnce()).waitSeconds).toBe(60);
    expect(captureRepeated).toHaveBeenCalledOnce();
});
