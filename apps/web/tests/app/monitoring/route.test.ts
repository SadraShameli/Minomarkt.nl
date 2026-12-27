import { ShopMode } from '@minomarkt/shared/mode';
import { getCurrentScope } from '@sentry/nextjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/monitoring/route';
import { register } from '~/instrumentation';

const OWN = 'https://invented@errors.example.test/1';
const VISITOR = '192.0.2.7';

const send =
    vi.fn<
        (address: string | URL, options?: RequestInit) => Promise<Response>
    >();

function envelope(dsn: string): string {
    return `${JSON.stringify({ dsn })}\n{"type":"event"}\n{}`;
}

function report(
    body = envelope(OWN),
    bytes = new TextEncoder().encode(body).length,
): Promise<Response> {
    return POST(
        new Request('https://shop.example.test/monitoring', {
            body,
            headers: {
                'cf-connecting-ip': VISITOR,
                'content-length': String(bytes),
                cookie: 'invented=secret',
                origin: 'https://shop.example.test',
                referer: 'https://shop.example.test/?key=invented',
                'user-agent': 'Invented Browser',
                'x-forwarded-for': `203.0.113.1, ${VISITOR}`,
            },
            method: 'POST',
        }),
    );
}

beforeEach(() => {
    getCurrentScope().setClient(undefined);
    send.mockReset().mockImplementation(() =>
        Promise.resolve(
            new Response('{"id":"invented"}', {
                headers: {
                    'set-cookie': 'invented=1',
                    'x-sentry-rate-limits': '60:error',
                },
            }),
        ),
    );
    vi.stubGlobal('fetch', send);
    vi.stubEnv('NEXT_PHASE', undefined);
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('SENTRY_DSN', OWN);
    vi.stubEnv('SHOP_MODE', ShopMode.Live);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('a report of a visitor', () => {
    it('goes to our own address at Sentry', async () => {
        await register();
        const answer = await report();
        expect(answer.status).toBe(200);
        expect(answer.headers.get('x-sentry-rate-limits')).toBe('60:error');
        expect(answer.headers.has('set-cookie')).toBe(false);
        expect(String(send.mock.calls[0]?.[0])).toMatch(
            /^https:\/\/errors\.example\.test\/api\/1\/envelope\//,
        );
    });

    it('goes without the address of the visitor and of the page', async () => {
        await register();
        await report();
        const headers = new Headers(send.mock.calls[0]?.[1]?.headers);
        expect(headers.get('user-agent')).toBe('Invented Browser');
        const passedOn = JSON.stringify([...headers]);
        for (const secret of [VISITOR, '203.0.113.1', 'key=', 'secret']) {
            expect(passedOn).not.toContain(secret);
        }
    });
});

describe('nothing goes to Sentry', () => {
    afterEach(() => {
        expect(send).not.toHaveBeenCalled();
    });

    it.each([ShopMode.Local, ShopMode.Test])('in the mode %s', async (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        await register();
        expect((await report()).status).toBe(404);
    });

    it('without an address', async () => {
        vi.stubEnv('SENTRY_DSN', '');
        await register();
        expect((await report()).status).toBe(404);
    });

    it('for the address of somebody else', async () => {
        await register();
        const other = envelope('https://other@errors.example.test/2');
        expect((await report(other)).status).toBe(403);
    });

    it.each([
        [0, 411],
        [1024 ** 2 + 1, 413],
    ])('with a length of %s', async (bytes, status) => {
        await register();
        expect((await report(undefined, bytes)).status).toBe(status);
    });
});
