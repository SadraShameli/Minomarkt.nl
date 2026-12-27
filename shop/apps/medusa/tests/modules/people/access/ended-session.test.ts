import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    endThisSession,
    isEnded,
} from '../../../../src/modules/people/access/ended-session.ts';

const NOW = new Date('2027-01-09T12:00:00Z');
const kept = new Map<string, unknown>();
const set = vi.fn(async ({ data, key }: { data: unknown; key: string }) => {
    kept.set(key, data);
});
const scope = {
    resolve: () => ({
        get: async ({ key }: { key: string }) => kept.get(key) ?? null,
        set,
    }),
} as unknown as MedusaContainer;
const tokenOf = (jti: string, seconds = 60) => ({
    exp: NOW.getTime() / 1000 + seconds,
    jti,
});

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    kept.clear();
    set.mockClear();
});

afterEach(() => {
    vi.useRealTimers();
});

it('ends one session, until its token ends by itself', async () => {
    await endThisSession(scope, tokenOf('one'));
    expect(await isEnded(scope, tokenOf('one'))).toBe(true);
    expect(await isEnded(scope, tokenOf('other'))).toBe(false);
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ ttl: 60 }));
});

it('keeps nothing of a token that is over already', async () => {
    await endThisSession(scope, tokenOf('one', -1));
    expect(set).not.toHaveBeenCalled();
});
