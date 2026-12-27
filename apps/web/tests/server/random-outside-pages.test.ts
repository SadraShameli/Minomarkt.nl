import { AsyncLocalStorage } from 'node:async_hooks';

import { afterEach, expect, it, vi } from 'vitest';

import { takeRandomOutsidePages } from '~/server/random-outside-pages';

const INVENTED_ID = '00000000-0000-4000-8000-000000000001';

const madePage = new AsyncLocalStorage<string>();

afterEach(() => {
    vi.restoreAllMocks();
});

it('lets shared work start and report without stopping the page', async () => {
    const askedFor: (string | undefined)[] = [];
    vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
        askedFor.push(madePage.getStore());
        return INVENTED_ID;
    });
    vi.spyOn(Math, 'random').mockImplementation(() => {
        askedFor.push(madePage.getStore());
        return 0.5;
    });
    takeRandomOutsidePages();
    const { forNobody } = await import('@minomarkt/observability/caller');
    const { captureError, logger } =
        await import('@minomarkt/observability/logger');
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);

    const answer = madePage.run('a page that is being made', () =>
        forNobody(() => {
            captureError(new Error('No answer'), { tag: 'kept' });
            return madePage.getStore();
        }),
    );

    expect(answer).toBe('a page that is being made');
    expect(askedFor.length).toBeGreaterThan(0);
    expect(new Set(askedFor)).toEqual(new Set([undefined]));
});
