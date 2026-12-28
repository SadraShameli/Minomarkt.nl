import { sentAddress, sentBody } from '@minomarkt/medusa/tests/sent-request';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { askSite, tellSite } from '~/lib/ask-site';
import { describeError } from '~/lib/describe-error';
import { statusOf } from '~/workflows/search/refresh-search';

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SITE_KEY: 'invented-key',
        SITE_URL: 'http://site.example.test',
    }),
}));

const ask = vi.fn<typeof fetch>();

beforeEach(() => {
    ask.mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('a question to the site', () => {
    it('carries the key, and follows no other address', async () => {
        await askSite('/internal/photos?photo=7');
        expect(sentAddress(ask)).toBe(
            'http://site.example.test/internal/photos?photo=7',
        );
        expect(ask.mock.calls[0]?.[1]).toMatchObject({
            headers: { 'x-site-key': 'invented-key' },
            method: 'GET',
            redirect: 'error',
        });
    });

    it('sends what it tells as JSON', async () => {
        await tellSite('/internal/refresh', { all: true });
        expect(sentBody(ask)).toEqual({ all: true });
        expect(ask.mock.calls[0]?.[1]).toMatchObject({
            headers: { 'content-type': 'application/json' },
            method: 'POST',
        });
    });

    it('fails with a number that is not taken for one of Algolia', async () => {
        ask.mockResolvedValue(new Response(null, { status: 403 }));
        const fault = await askSite('/internal/photos?search=Anna').catch(
            (error: unknown) => error,
        );
        expect(fault).toMatchObject({
            message: 'The site answered 403 to /internal/photos.',
        });
        expect(describeError(fault)).toBe('Error site_403');
        expect(statusOf(fault)).toBeNull();
    });
});
