import { captureError } from '@minomarkt/observability/logger';
import { ContentPlace } from '@minomarkt/shared/values/content-place';
import { Role } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { exchangeCode, readStaff } from '~/content/sign-in/medusa-staff';

const { CMS, SITE, SITE_KEY } = vi.hoisted(() => ({
    CMS: 'https://cms.example.test',
    SITE: 'https://shop.example.test',
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureError: vi.fn(),
}));
vi.mock('~/environment', () => ({
    environment: {
        CMS_ADDRESS: `${CMS}/`,
        MEDUSA_PUBLISHABLE_KEY: 'pk_invented',
        MEDUSA_URL: 'http://medusa.example.test:9000',
        SITE_ADDRESS: `${SITE}/`,
        SITE_KEY,
    },
}));

vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));

const HANDLE = 'h'.repeat(43);
const STATE = 's'.repeat(43);
const PERSON = { name: 'Eigenaar', role: Role.Owner, userId: 'user_1' };

const ask =
    vi.fn<
        (address: string | URL, options?: RequestInit) => Promise<Response>
    >();

function headersOf(extra: Record<string, string> = {}): Headers {
    return new Headers({
        cookie: `other=1; __Host-staff=${HANDLE}`,
        'sec-fetch-site': 'same-origin',
        ...extra,
    });
}

function headersWithoutPlace(extra: Record<string, string> = {}): Headers {
    return new Headers({ cookie: `__Host-staff=${HANDLE}`, ...extra });
}

beforeEach(() => {
    vi.mocked(captureError).mockClear();
    vi.stubGlobal('fetch', ask);
    ask.mockResolvedValue(Response.json(PERSON));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    ask.mockReset();
});

describe('readStaff', () => {
    it('gives the person and asks with the key of the site', async () => {
        await expect(readStaff(headersOf(), 'GET')).resolves.toEqual(PERSON);
        const address = ask.mock.calls[0]?.[0];
        const options = ask.mock.calls[0]?.[1];
        expect(String(address)).toBe(
            'http://medusa.example.test:9000/internal/staff/check',
        );
        expect(options).toMatchObject({
            body: JSON.stringify({ handle: HANDLE, place: ContentPlace.Shop }),
            cache: 'no-store',
            headers: { 'x-site-key': SITE_KEY },
            method: 'POST',
        });
    });

    it('keeps only the id, name and role', async () => {
        ask.mockResolvedValue(
            Response.json({ ...PERSON, email: 'eigenaar@example.test' }),
        );
        await expect(readStaff(headersOf())).resolves.toEqual(PERSON);
    });

    it.each([401, 403])(
        'takes the refusal %i as not signed in',
        async (status) => {
            ask.mockResolvedValue(new Response(null, { status }));
            await expect(readStaff(headersOf())).resolves.toBeNull();
            expect(captureError).not.toHaveBeenCalled();
        },
    );

    it('sends nothing of a customer or visitor', async () => {
        await readStaff(headersOf());
        const headers = new Headers(ask.mock.calls[0]?.[1]?.headers);
        expect(headers.has('authorization')).toBe(false);
        expect(headers.has('x-visitor-ip')).toBe(false);
    });

    it.each([
        ['no answer', () => Promise.reject(new Error('time is up'))],
        [
            'a fault of Medusa',
            () => Promise.resolve(new Response(null, { status: 500 })),
        ],
        [
            'an unknown role',
            () => Promise.resolve(Response.json({ ...PERSON, role: 'admin' })),
        ],
        [
            'an answer without a person',
            () => Promise.resolve(Response.json({})),
        ],
        ['no JSON', () => Promise.resolve(new Response('<html>'))],
    ])('takes %s as not signed in, and reports it', async (_, answer) => {
        ask.mockImplementation(answer);
        await expect(readStaff(headersOf())).resolves.toBeNull();
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('gives up after three seconds', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        await readStaff(headersOf());
        expect(timeout).toHaveBeenCalledWith(3000);
    });

    it.each([undefined, '__Host-staff=short', '__Host-staff=a b'])(
        'does not ask Medusa with the cookie %s',
        async (cookie) => {
            const headers = new Headers({ 'sec-fetch-site': 'same-origin' });
            if (cookie !== undefined) {
                headers.set('cookie', cookie);
            }
            await expect(readStaff(headers)).resolves.toBeNull();
            expect(ask).not.toHaveBeenCalled();
        },
    );
});

describe('where a request comes from', () => {
    it.each(['GET', 'POST', 'PATCH', 'DELETE', undefined])(
        'accepts %s from the own site',
        async (method) => {
            const headers = headersOf({ origin: SITE });
            await expect(readStaff(headers, method)).resolves.toEqual(PERSON);
        },
    );

    it.each([
        ['another website', 'https://evil.example.test', 'cross-site'],
        ['the staff address', 'https://staff.example.test', 'same-site'],
        ['a hidden origin', 'null', 'cross-site'],
    ])('refuses %s', async (_, origin, place) => {
        const headers = headersOf({ origin, 'sec-fetch-site': place });
        await expect(readStaff(headers, 'POST')).resolves.toBeNull();
        await expect(readStaff(headers, 'GET')).resolves.toBeNull();
        await expect(readStaff(headers)).resolves.toBeNull();
        expect(ask).not.toHaveBeenCalled();
    });

    it.each(['POST', 'PATCH', 'PUT', 'DELETE'])(
        'refuses %s without an origin',
        async (method) => {
            await expect(readStaff(headersOf(), method)).resolves.toBeNull();
        },
    );

    it('refuses reading without an origin and without a place', async () => {
        await expect(
            readStaff(headersWithoutPlace(), 'GET'),
        ).resolves.toBeNull();
    });

    it('accepts the way back from the staff address', async () => {
        const headers = headersOf({
            'sec-fetch-dest': 'document',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'same-site',
        });
        await expect(readStaff(headers, 'GET')).resolves.toEqual(PERSON);
        await expect(readStaff(headers, 'POST')).resolves.toBeNull();
    });

    it('refuses a frame or picture on another website', async () => {
        const headers = headersOf({
            'sec-fetch-dest': 'iframe',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-site': 'cross-site',
        });
        await expect(readStaff(headers, 'GET')).resolves.toBeNull();
    });
});

describe('readStaff at the page editor', () => {
    const atEditor = (origin: string) =>
        headersOf({ host: 'cms.example.test', origin });

    it('accepts its own origin and says which host it is', async () => {
        await expect(readStaff(atEditor(CMS), 'POST')).resolves.toEqual(PERSON);
        expect(ask.mock.calls[0]?.[1]?.body).toBe(
            JSON.stringify({ handle: HANDLE, place: ContentPlace.Editor }),
        );
    });

    it('refuses the shop, though it is the same site', async () => {
        await expect(readStaff(atEditor(SITE), 'POST')).resolves.toBeNull();
        expect(ask).not.toHaveBeenCalled();
    });

    it('is not refused to the editor at the shop', async () => {
        const headers = headersOf({ host: 'shop.example.test', origin: CMS });
        await expect(readStaff(headers, 'POST')).resolves.toBeNull();
    });
});

describe('exchangeCode', () => {
    it('gives the handle for a code and its state', async () => {
        ask.mockResolvedValue(Response.json({ handle: HANDLE }));
        await expect(
            exchangeCode('code', STATE, ContentPlace.Editor),
        ).resolves.toBe(HANDLE);
        expect(ask.mock.calls[0]?.[1]?.body).toBe(
            JSON.stringify({
                code: 'code',
                place: ContentPlace.Editor,
                state: STATE,
            }),
        );
    });

    it.each([
        ['a refusal', new Response(null, { status: 401 })],
        ['a handle that is no handle', Response.json({ handle: 'a; b' })],
    ])('gives nothing after %s', async (_, answer) => {
        ask.mockResolvedValue(answer);
        await expect(
            exchangeCode('code', STATE, ContentPlace.Shop),
        ).resolves.toBeNull();
    });
});
