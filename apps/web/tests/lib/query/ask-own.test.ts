import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as z from 'zod';

import { UNTIL_BROWSER_CLOSES, writeCookie } from '~/features/consent/choice';
import { askOwn } from '~/lib/query/ask-own';
import { SiteRefusal } from '~/lib/query/ask-site';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

const Answer = z.object({ name: z.string() });
const ask = vi.fn<typeof fetch>();
const client = createQueryClient();
const renew = vi.spyOn(client, 'invalidateQueries');

function askName() {
    return askOwn('cus_1', '/api/account/details', Answer, {
        client,
        signal: new AbortController().signal,
    });
}

beforeEach(() => {
    vi.stubGlobal('fetch', ask);
    writeCookie('mino_signed_in', 'first', UNTIL_BROWSER_CLOSES);
    renew.mockResolvedValue();
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('says for whom it asks', async () => {
    ask.mockResolvedValue(Response.json({ name: 'Noor' }));
    await expect(askName()).resolves.toEqual({ name: 'Noor' });
    expect(new Headers(ask.mock.lastCall?.[1]?.headers).get('x-page-person')).toBe(
        'cus_1',
    );
    expect(renew).not.toHaveBeenCalled();
});

it.each([401, 409])('asks who it is after status %i', async (status) => {
    ask.mockResolvedValue(new Response(null, { status }));
    await expect(askName()).rejects.toThrow(SiteRefusal);
    expect(renew).toHaveBeenCalledExactlyOnceWith({
        queryKey: queryKeys.visitor,
    });
});

it('throws an answer away when somebody else signed in meanwhile', async () => {
    ask.mockImplementation(() => {
        writeCookie('mino_signed_in', 'second', UNTIL_BROWSER_CLOSES);
        return Promise.resolve(Response.json({ name: 'Noor' }));
    });
    await expect(askName()).rejects.toThrow(SiteRefusal);
    expect(renew).toHaveBeenCalledOnce();
});
