import type { MedusaContainer } from '@medusajs/framework/types';
import type { PostcodeQuestion } from '@minomarkt/shared/shapes/addresses';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findAddress } from '../../../src/lib/postcode/client.ts';
import { readProblem } from '../../../src/lib/problem.ts';

const { captureException, readKey } = vi.hoisted(() => ({
    captureException: vi.fn(),
    readKey: vi.fn(),
}));

vi.mock('@sentry/bun', () => ({ captureException }));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({ readKey }));

const FOUND = { city: 'Voorbeeldstad', street: 'Voorbeeldstraat' };
const QUESTION: PostcodeQuestion = {
    addition: '',
    number: '12',
    postcode: '1234 ab',
};

const answer = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const cache = { get: vi.fn(), set: vi.fn() };
const scope = { resolve: () => cache } as unknown as MedusaContainer;

function find(changes: Partial<PostcodeQuestion> = {}) {
    return findAddress(scope, { ...QUESTION, ...changes });
}

async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (reason: unknown) => reason,
    );
    return readProblem(error)?.code;
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubGlobal('fetch', answer);
    cache.get.mockResolvedValue(null);
    cache.set.mockResolvedValue(undefined);
    readKey.mockImplementation(async (_: string, name: string) => ({
        ok: true,
        value: `invented-${name}`,
    }));
    answer.mockResolvedValue(Response.json({ ...FOUND, houseNumber: 12 }));
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('an address by postcode', () => {
    it('is asked with key and secret, and kept 30 days', async () => {
        expect(await find({ addition: 'A/1' })).toEqual(FOUND);
        const [url, init] = answer.mock.calls[0] ?? [];
        expect(url).toBe(
            'https://api.postcode.eu/nl/v1/addresses/postcode/1234AB/12/A%2F1',
        );
        expect(new Headers(init?.headers).get('authorization')).toBe(
            `Basic ${btoa('invented-postcodeKey:invented-postcodeSecret')}`,
        );
        expect(cache.set).toHaveBeenCalledExactlyOnceWith({
            data: FOUND,
            key: 'postcode:1234ab/12/a%2f1',
            tags: [],
            ttl: 2_592_000,
        });
    });

    it('comes from what was kept', async () => {
        cache.get.mockResolvedValue(FOUND);
        expect(await find()).toEqual(FOUND);
        expect(answer).not.toHaveBeenCalled();
    });

    it('is still found when nothing can be kept', async () => {
        cache.get.mockRejectedValue(new Error('invented fault'));
        cache.set.mockRejectedValue(new Error('invented fault'));
        expect(await find()).toEqual(FOUND);
    });

    it.each(['', '123 AB', '1234 A', '12345 AB', '1234 AB/../x'])(
        'is refused for the postcode "%s"',
        async (postcode) => {
            expect(await problemOf(find({ postcode }))).toBe(
                'postcode_invalid',
            );
            expect(answer).not.toHaveBeenCalled();
        },
    );

    it.each(['', 'a'])('asks a number instead of "%s"', async (number) => {
        expect(await problemOf(find({ number }))).toBe('details_missing');
        expect(answer).not.toHaveBeenCalled();
    });

    it('that does not exist is not kept', async () => {
        answer.mockResolvedValue(new Response('{}', { status: 404 }));
        expect(await problemOf(find())).toBe('postcode_unknown');
        expect(cache.set).not.toHaveBeenCalled();
        expect(captureException).not.toHaveBeenCalled();
    });
});

describe('a search that does not work', () => {
    it.each([
        ['a refused key', () => new Response('{}', { status: 401 })],
        ['a fault', () => new Response('', { status: 500 })],
        ['no JSON', () => new Response('<html>')],
        ['no street', () => Response.json({ city: 'Voorbeeldstad' })],
    ])('says so for %s, and reports it', async (_, reply) => {
        answer.mockResolvedValue(reply());
        expect(await problemOf(find())).toBe('postcode_unavailable');
        expect(captureException).toHaveBeenCalledOnce();
        const report = String(captureException.mock.calls[0]?.[0]);
        expect(report).not.toMatch(/1234|invented-/);
    });

    it('says so without an answer', async () => {
        answer.mockRejectedValue(new DOMException('late', 'TimeoutError'));
        expect(await problemOf(find())).toBe('postcode_unavailable');
    });

    it('asks nobody without a key', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'missing' });
        expect(await problemOf(find())).toBe('postcode_unavailable');
        expect(answer).not.toHaveBeenCalled();
    });

    it('asks nobody on a local shop', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await problemOf(find())).toBe('postcode_unavailable');
        expect(answer).not.toHaveBeenCalled();
    });
});
