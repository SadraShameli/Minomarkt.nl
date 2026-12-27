import { ShopMode } from '@minomarkt/shared/mode';
import { ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/monitoring/route';

const { readSettings, startTry } = vi.hoisted(() => ({
    readSettings: vi.fn(),
    startTry: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ readSettings }));
vi.mock('~/server/wrong-tries', () => ({ startTry }));

const OWN = 'https://invented@errors.example.test/1';
const VISITOR = '192.0.2.7';

const send = vi.fn<
    (address: string | URL, options?: RequestInit) => Promise<Response>
>();

function envelope(dsn: string): string {
    return `${JSON.stringify({ dsn })}\n{"type":"event"}\n{}`;
}

function report(
    body = envelope(OWN),
    headers: Readonly<Record<string, string>> = {},
): Promise<Response> {
    return POST(
        new Request('https://shop.example.test/monitoring', {
            body,
            headers: {
                'content-length': String(new TextEncoder().encode(body).length),
                cookie: 'invented=secret',
                origin: 'https://shop.example.test',
                referer: 'https://shop.example.test/?key=invented',
                'user-agent': 'Invented Browser',
                'x-forwarded-for': `203.0.113.1, ${VISITOR}`,
                ...headers,
            },
            method: 'POST',
        }),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', ShopMode.Live);
    vi.stubGlobal('fetch', send);
    readSettings.mockResolvedValue({ errors: { browserDsn: OWN } });
    startTry.mockResolvedValue({ waitSeconds: 0 });
    send.mockResolvedValue(
        new Response('{"id":"invented"}', {
            headers: {
                'set-cookie': 'invented=1',
                'x-sentry-rate-limits': '60:error',
            },
        }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('a report of a visitor', () => {
    it('goes to our own address at Sentry', async () => {
        const answer = await report();
        expect(answer.status).toBe(200);
        expect(answer.headers.get('x-sentry-rate-limits')).toBe('60:error');
        expect(answer.headers.has('set-cookie')).toBe(false);
        expect(String(send.mock.calls[0]?.[0])).toMatch(
            /^https:\/\/errors\.example\.test\/api\/1\/envelope\//,
        );
        expect(startTry).toHaveBeenCalledExactlyOnceWith(
            'error_reports',
            VISITOR,
        );
    });

    it('goes without the address of the visitor and of the page', async () => {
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
        expect((await report()).status).toBe(404);
        expect(readSettings).not.toHaveBeenCalled();
    });

    it.each([
        ['is off', { errors: { browserDsn: '' } }],
        ['cannot be read', { code: ProblemCode.Busy, values: {} }],
    ])('when the setting %s', async (_name, settings) => {
        readSettings.mockResolvedValue(settings);
        expect((await report()).status).toBe(404);
    });

    it('for the address of somebody else', async () => {
        const other = envelope('https://other@errors.example.test/2');
        expect((await report(other)).status).toBe(403);
    });

    it.each([
        ['0', 411],
        [String(1024 ** 2 + 1), 413],
    ])('with a length of %s', async (length, status) => {
        const answer = await report(undefined, { 'content-length': length });
        expect(answer.status).toBe(status);
        expect(startTry).not.toHaveBeenCalled();
    });

    it('after too many reports', async () => {
        startTry.mockResolvedValue({ waitSeconds: 60 });
        const answer = await report();
        expect(answer.status).toBe(429);
        expect(answer.headers.get('retry-after')).toBe('60');
    });
});
