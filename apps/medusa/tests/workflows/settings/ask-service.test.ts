import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    askAlgoliaSearchKey,
    askAlgoliaWriteKey,
    askBird,
    askBrevoList,
    askPostcode,
    askTelegram,
} from '~/workflows/settings/ask-service';

const calls = vi.hoisted(() => ({
    fetch: vi.fn(),
    getApiKey: vi.fn(),
    getMe: vi.fn(),
    readBrevoList: vi.fn(),
}));

vi.mock('grammy', () => ({
    Api: class {
        getMe = calls.getMe;
    },
}));
vi.mock('~/lib/brevo/client', () => ({
    readBrevoAccount: vi.fn(),
    readBrevoList: calls.readBrevoList,
}));
vi.mock('algoliasearch', () => ({
    algoliasearch: () => ({ getApiKey: calls.getApiKey }),
}));

const WRITE_RIGHTS = [
    'browse',
    'addObject',
    'deleteObject',
    'deleteIndex',
    'editSettings',
];

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
    vi.stubGlobal('fetch', calls.fetch);
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('asking a service about a key', () => {
    it('asks in the mode test', async () => {
        calls.getMe.mockResolvedValue({ is_bot: true });
        expect(await askTelegram('invented-token')).toBe('good');
        expect(calls.getMe).toHaveBeenCalledOnce();
    });

    it('asks nothing in the mode local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await askTelegram('invented-token')).toBe('not_asked');
        expect(calls.getMe).not.toHaveBeenCalled();
    });

    it.each([
        [{ error_code: 401 }, 'refused'],
        [{ error_code: 429 }, 'unknown'],
        [new Error('no answer'), 'unknown'],
    ])('reads the fault %o as %s', async (fault, answer) => {
        calls.getMe.mockRejectedValue(fault);
        expect(await askTelegram('invented-token')).toBe(answer);
    });

    it('refuses a list that does not exist at Brevo', async () => {
        calls.readBrevoList.mockRejectedValue({ statusCode: 404 });
        expect(await askBrevoList('invented-key', '12')).toBe('refused');
        expect(calls.readBrevoList).toHaveBeenCalledWith('invented-key', 12);
    });

    it('refuses a search key that may write', async () => {
        calls.getApiKey.mockResolvedValue({ acl: ['search'] });
        expect(await askAlgoliaSearchKey('APP', 'key')).toBe('good');
        calls.getApiKey.mockResolvedValue({ acl: ['search', 'addObject'] });
        expect(await askAlgoliaSearchKey('APP', 'key')).toBe('refused');
    });

    it('does not call a key refused when the quota is used up', async () => {
        calls.getApiKey.mockRejectedValue(
            Object.assign(new Error('Operations quota exceeded.'), {
                status: 403,
            }),
        );
        expect(await askAlgoliaSearchKey('APP', 'key')).toBe('over_quota');
    });

    it('keeps inventory access off the public search key', async () => {
        calls.getApiKey.mockResolvedValue({ acl: ['search', 'browse'] });
        expect(await askAlgoliaSearchKey('APP', 'key')).toBe('refused');
    });

    it('requires browse even when the key can write', async () => {
        calls.getApiKey.mockResolvedValue({ acl: WRITE_RIGHTS });
        expect(await askAlgoliaWriteKey('APP', 'key')).toBe('good');
        calls.getApiKey.mockResolvedValue({ acl: WRITE_RIGHTS.slice(1) });
        expect(await askAlgoliaWriteKey('APP', 'key')).toBe('refused');
    });

    it('asks Bird in the region of the key', async () => {
        calls.fetch.mockResolvedValue(new Response('{}'));
        expect(await askBird('bk_eu1_invented')).toBe('good');
        expect(calls.fetch.mock.calls[0]?.[0]).toMatch(
            /^https:\/\/eu1\.platform\.bird\.com\//,
        );
    });

    it('does not call a Bird key without the right to read refused', async () => {
        calls.fetch.mockResolvedValue(new Response('{}', { status: 403 }));
        expect(await askBird('bk_eu1_invented')).toBe('unknown');
    });

    it('refuses a wrong pair of Postcode.eu', async () => {
        calls.fetch.mockResolvedValue(new Response('{}', { status: 401 }));
        expect(await askPostcode('key', 'secret')).toBe('refused');
    });
});
