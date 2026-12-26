import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    cleanUpSite,
    clearPrintContent,
    forgetCards,
    forgetReceivers,
    forgetTelegramMessages,
} from '../../../../src/workflows/running/clean-up/elsewhere.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('../../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented-key',
        SITE_URL: 'http://site.example.test',
    }),
}));
vi.mock('../../../../src/workflows/messages/forget-receiver.ts', () => ({
    forgetReceiver: () => ({ run }),
}));

vi.mock('../../../../src/workflows/telegram/forget-card.ts', () => ({
    forgetCard: () => ({ run }),
}));
vi.mock('../../../../src/workflows/telegram/forget-messages.ts', () => ({
    forgetMessages: () => ({ run }),
}));

const DAYS_AGO_90 = new Date('2027-01-10T02:00:00.000Z');
const ask = vi.fn<typeof fetch>();
const clearOldContent = vi.fn();
const scope = {
    resolve: () => ({ clearOldContent }),
} as unknown as MedusaContainer;

const done = {
    earlierPhotos: 0,
    finishedJobs: 1,
    photosPassedOn: 2,
    photosWaiting: 0,
    unknownAddresses: 3,
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-04-10T02:00:00.000Z') });
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('forgets receivers after 90 days and counts both tables', async () => {
    run.mockResolvedValue({ result: { messages: 3, notifications: 2 } });
    expect(await forgetReceivers(scope)).toBe(5);
    expect(run).toHaveBeenCalledWith({ input: { before: DAYS_AGO_90 } });
});

it('empties prints of 90 days in small groups until none is left', async () => {
    clearOldContent.mockResolvedValueOnce(500).mockResolvedValueOnce(7);
    expect(await clearPrintContent(scope)).toBe(507);
    expect(clearOldContent).toHaveBeenCalledTimes(2);
    expect(clearOldContent).toHaveBeenCalledWith(DAYS_AGO_90, 500);
});

it.each([
    ['cards', forgetCards],
    ['other messages', forgetTelegramMessages],
])('counts %s in Telegram and fails when one stays', async (_name, forget) => {
    run.mockResolvedValueOnce({ result: { done: 4, failed: 0 } });
    expect(await forget(scope)).toBe(4);
    run.mockResolvedValueOnce({ result: { done: 3, failed: 1 } });
    await expect(forget(scope)).rejects.toThrow('1 messages in Telegram');
});

describe('the site', () => {
    it('cleans up itself and gives its numbers', async () => {
        ask.mockResolvedValue(Response.json(done));
        expect(await cleanUpSite()).toBe(6);
        const [address, request] = ask.mock.calls[0] ?? [];
        expect(String(address)).toBe(
            'http://site.example.test/internal/clean-up',
        );
        expect(request).toMatchObject({
            headers: { 'x-site-key': 'invented-key' },
            method: 'POST',
        });
    });

    it.each([
        ['a refusal', new Response(null, { status: 500 }), '500'],
        [
            'a photo that waits',
            Response.json({ ...done, photosWaiting: 1 }),
            '1 photos',
        ],
    ])('fails loud for %s', async (_name, answer, text) => {
        ask.mockResolvedValue(answer);
        await expect(cleanUpSite()).rejects.toThrow(text);
    });
});
