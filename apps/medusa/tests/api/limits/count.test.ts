import { visitorOf } from '@minomarkt/observability/visitor';
import { LimitName, LIMITS } from '@minomarkt/shared/limits';
import { redis, rows } from '@minomarkt/tests/stubs/limit-redis';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { countAttempt, giveBackAttempt, isReached } from '~/api/limits/count';

const { captureError } = vi.hoisted(() => ({ captureError: vi.fn() }));

vi.mock(
    '@minomarkt/observability/redis',
    () => import('@minomarkt/tests/stubs/limit-redis'),
);
vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-person-key-with-enough-characters',
        REDIS_URL: 'redis://127.0.0.1:6379',
        SITE_KEY: 'invented-site-key-with-enough-characters',
    }),
}));

const VISITOR = '192.0.2.1';

async function countTimes(
    name: LimitName,
    subject: string,
    times: number,
): Promise<void> {
    for (let turn = 0; turn < times; turn += 1) {
        await countAttempt(name, subject);
    }
}

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    rows.clear();
    redis.isReady = true;
    captureError.mockClear();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('countAttempt', () => {
    const name = LimitName.CheckoutSubmit;
    const { number, seconds } = LIMITS[name];

    it('allows the last try and refuses the next one', async () => {
        await countTimes(name, VISITOR, number - 1);
        expect(await countAttempt(name, VISITOR)).toEqual({
            allowed: true,
            waitSeconds: 0,
        });
        expect(await countAttempt(name, VISITOR)).toEqual({
            allowed: false,
            waitSeconds: seconds,
        });
    });

    it('starts again at the end of the period, counted from the first try', async () => {
        await countAttempt(name, VISITOR);
        vi.advanceTimersByTime((seconds - 10) * 1000);
        await countTimes(name, VISITOR, number);
        expect(await countAttempt(name, VISITOR)).toEqual({
            allowed: false,
            waitSeconds: 10,
        });
        vi.advanceTimersByTime(10_000);
        expect((await countAttempt(name, VISITOR)).allowed).toBe(true);
    });

    it('counts each subject and each limit apart', async () => {
        await countTimes(name, VISITOR, number + 1);
        expect((await countAttempt(name, '192.0.2.2')).allowed).toBe(true);
        expect(
            (await countAttempt(LimitName.ProductReview, VISITOR)).allowed,
        ).toBe(true);
    });

    it('counts an IPv4 address written as IPv6 as the same visitor', async () => {
        await countTimes(name, visitorOf(VISITOR, name) ?? '', number);
        const mapped = visitorOf(`::ffff:${VISITOR}`, name) ?? '';
        expect((await countAttempt(name, mapped)).allowed).toBe(false);
    });

    it('keeps no subject in readable form', async () => {
        await countAttempt(LimitName.MagicLinkEmail, 'guest@example.test');
        expect([...rows.keys()].join(',')).not.toMatch(/guest|example/);
    });

    it('counts everybody together when a limit has no subject', async () => {
        await countTimes(LimitName.NewsletterInviteTotal, 'everybody', 100);
        expect(
            (await countAttempt(LimitName.NewsletterInviteTotal)).allowed,
        ).toBe(false);
    });

    it('never counts together when the subject is forgotten', async () => {
        await expect(countAttempt(LimitName.FormReceipt)).rejects.toThrow(
            LimitName.FormReceipt,
        );
    });
});

describe('isReached', () => {
    const name = LimitName.ChatWebhookAuthFail;

    it('lets another address through after ten wrong secrets', async () => {
        await countTimes(name, VISITOR, 9);
        expect((await isReached(name, VISITOR)).allowed).toBe(true);
        await countAttempt(name, VISITOR);
        expect(await isReached(name, VISITOR)).toEqual({
            allowed: false,
            waitSeconds: 300,
        });
        expect((await isReached(name, '192.0.2.2')).allowed).toBe(true);
    });

    it('counts nothing itself', async () => {
        await isReached(name, VISITOR);
        expect(rows.size).toBe(0);
    });
});

describe('giveBackAttempt', () => {
    it('takes one try off', async () => {
        await countTimes(LimitName.LoginUser, 'guest@example.test', 5);
        await giveBackAttempt(LimitName.LoginUser, 'guest@example.test');
        expect(
            (await countAttempt(LimitName.LoginUser, 'guest@example.test'))
                .allowed,
        ).toBe(true);
    });

    it('gives no extra try in the next period', async () => {
        const name = LimitName.LoginUser;
        await countAttempt(name, VISITOR);
        vi.advanceTimersByTime(LIMITS[name].seconds * 1000);
        await giveBackAttempt(name, VISITOR);
        await countTimes(name, VISITOR, LIMITS[name].number);
        expect((await countAttempt(name, VISITOR)).allowed).toBe(false);
    });
});

describe('without Redis', () => {
    beforeEach(() => {
        redis.isReady = false;
    });

    it.each([
        [LimitName.CartChange, true],
        [LimitName.LoginIp, false],
    ])('answers for %s by its column: %s', async (name, allowed) => {
        expect((await countAttempt(name, VISITOR)).allowed).toBe(allowed);
        expect((await isReached(name, VISITOR)).allowed).toBe(allowed);
    });

    it('names a time to wait when it refuses', async () => {
        const { isUncounted, waitSeconds } = await countAttempt(
            LimitName.LoginIp,
            VISITOR,
        );
        expect(isUncounted).toBe(true);
        expect(waitSeconds).toBeGreaterThan(0);
    });

    it('reports once per limit and minute', async () => {
        vi.advanceTimersByTime(3_600_000);
        await countTimes(LimitName.Postcode, VISITOR, 3);
        expect(captureError).toHaveBeenCalledTimes(1);
        await countAttempt(LimitName.PickupSlots, VISITOR);
        expect(captureError).toHaveBeenCalledTimes(2);
        vi.advanceTimersByTime(60_000);
        await countAttempt(LimitName.Postcode, VISITOR);
        expect(captureError).toHaveBeenCalledTimes(3);
    });
});
