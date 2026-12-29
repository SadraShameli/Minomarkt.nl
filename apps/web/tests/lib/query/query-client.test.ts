import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    createQueryClient,
    currentQueryClient,
} from '~/lib/query/query-client';

const KEY = ['everybody', 'invented'];

afterEach(() => {
    vi.unstubAllGlobals();
});

async function timesAsked(refusal: Error): Promise<number> {
    const ask = vi.fn().mockRejectedValue(refusal);
    await createQueryClient()
        .query({ queryFn: ask, queryKey: KEY, retryDelay: 0 })
        .catch(() => undefined);
    return ask.mock.calls.length;
}

describe('what the browser knows of the shop', () => {
    it('is fresh for five minutes, unless a question says otherwise', () => {
        expect(createQueryClient().getDefaultOptions().queries?.staleTime).toBe(
            300_000,
        );
    });

    it('is never shared between two requests on the server', () => {
        expect(currentQueryClient()).not.toBe(currentQueryClient());
    });

    it('is one memory in a browser', () => {
        vi.stubGlobal('window', globalThis);
        expect(currentQueryClient()).toBe(currentQueryClient());
    });

    it('is asked once more in a browser when no answer came', async () => {
        vi.stubGlobal('window', globalThis);
        await expect(
            timesAsked(new TypeError('Failed to fetch')),
        ).resolves.toBe(2);
    });

    it('is not asked again after a refusal of the shop', async () => {
        vi.stubGlobal('window', globalThis);
        await expect(
            timesAsked(new Error('The site got status 429.')),
        ).resolves.toBe(1);
    });

    it('is asked once on the server', async () => {
        await expect(timesAsked(new TypeError('fetch failed'))).resolves.toBe(
            1,
        );
    });
});
