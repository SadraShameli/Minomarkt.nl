import { createMedusaContainer } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    isCache,
    refreshSite,
} from '../../../src/workflows/system/refresh-site.ts';

const calls = vi.hoisted(() => ({
    fetch: vi.fn(),
    logAction: vi.fn(),
    send: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented-site-key',
        SITE_URL: 'http://web.example.test:3000',
    }),
}));
vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: (work: (redis: object) => unknown) =>
        work({ send: calls.send }),
}));
vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};

async function refresh() {
    const { result } = await refreshSite(createMedusaContainer()).run({
        input: { channel: Channel.Telegram, key: 'invented-key', person: owner },
    });
    return result;
}

beforeEach(() => {
    vi.stubGlobal('fetch', calls.fetch);
    calls.fetch.mockResolvedValue(new Response(null, { status: 204 }));
    calls.send.mockResolvedValue(['0', []]);
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('emptying the caches', () => {
    it('empties every name of the site', async () => {
        expect(await refresh()).toEqual({
            emptied: ['shop', 'site'],
            unanswered: [],
        });
        expect(JSON.parse(calls.fetch.mock.calls[0]?.[1].body)).toEqual({
            all: true,
        });
    });

    it('goes through all keys and leaves codes alone', async () => {
        calls.send
            .mockResolvedValueOnce(['7', ['mc:123', 'mc:order-pass']])
            .mockResolvedValueOnce([1])
            .mockResolvedValueOnce(['0', ['mc:content-code:abc']]);
        await refresh();
        expect(
            calls.send.mock.calls.filter(([command]) => command === 'UNLINK'),
        ).toEqual([['UNLINK', ['mc:123']]]);
    });

    it.each([
        'limit:login_ip:1',
        'sess:1',
        'mc:claim-orders:1',
        'mc:content-code:1',
        'mc:content-handle:1',
        'mc:reorder_click:1',
    ])('never takes %s for a cache', (key) => {
        expect(isCache(key)).toBe(false);
    });

    it('names what did not answer', async () => {
        calls.fetch.mockRejectedValue(new Error('no answer'));
        expect(await refresh()).toEqual({
            emptied: ['shop'],
            unanswered: ['site'],
        });
        expect(calls.logAction.mock.calls[0]?.[0]).toMatchObject({
            channel: 'telegram',
            details: { emptied: 1, unanswered: 1 },
        });
    });
});
