import type { SubscriberArgs } from '@medusajs/framework';
import { sentAddress, sentBody } from '@minomarkt/medusa/tests/sent-request';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import listener, { config } from '~/subscribers/site/refresh';

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented-key-of-this-test-only-1',
        SITE_URL: 'http://site.example.test',
    }),
}));

const ask = vi.fn<typeof fetch>();
const DISH = { categoryIds: [], dishIds: ['prod_1'], packageIds: [] };

function hear(name: string, data: unknown): Promise<void> {
    return listener({
        container: { resolve: () => ({ error: vi.fn() }) },
        event: { data, name },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    ask.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it('listens to dishes and settings', () => {
    expect(config).toEqual({
        event: ['shop.dish.changed', 'shop.settings.changed'],
    });
});

it('passes the event on to the site', async () => {
    await hear('shop.dish.changed', DISH);
    const options = ask.mock.calls[0]?.[1];
    expect(sentAddress(ask)).toBe('http://site.example.test/internal/refresh');
    expect(sentBody(ask)).toEqual({
        content: DISH,
        event: 'shop.dish.changed',
    });
    expect(new Headers(options?.headers).get('x-site-key')).toBe(
        'invented-key-of-this-test-only-1',
    );
});

it('fails loud, so Medusa tries again', async () => {
    ask.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(hear('shop.dish.changed', DISH)).rejects.toThrow('503');
});
