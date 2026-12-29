import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HumanAction } from '~/lib/human-action';
import {
    checkHuman,
    humanCheckSiteKey,
    HumanState,
} from '~/server/human-check';

interface Settings {
    readonly SITE_ADDRESS: string;
    TURNSTILE_SECRET_KEY: string | undefined;
    TURNSTILE_SITE_KEY: string | undefined;
}

const { captureError, settings } = vi.hoisted(() => {
    const shopSettings: Settings = {
        SITE_ADDRESS: 'https://shop.example.test',
        TURNSTILE_SECRET_KEY: 'invented-secret',
        TURNSTILE_SITE_KEY: 'invented-site-key',
    };
    return { captureError: vi.fn(), settings: shopSettings };
});

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/environment', () => ({ environment: settings }));
vi.mock('~/server/visitor-address', () => ({
    readVisitorAddress: () => Promise.resolve('192.0.2.1'),
}));

const ask = vi.fn<typeof fetch>();
const RIGHT = {
    action: HumanAction.SignIn,
    hostname: 'shop.example.test',
    success: true,
};

function answer(said: object): void {
    ask.mockResolvedValue(Response.json(said));
}

function check(token: string | null = 'token') {
    return checkHuman(token, HumanAction.SignIn);
}

beforeEach(() => {
    settings.TURNSTILE_SECRET_KEY = 'invented-secret';
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubGlobal('fetch', ask);
    answer(RIGHT);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('the check of a human', () => {
    it('passes a token of this host and this form', async () => {
        await expect(check()).resolves.toBe(HumanState.Passed);
        const [, sent] = ask.mock.calls[0] ?? [];
        expect(sent?.body).toEqual(
            new URLSearchParams({
                response: 'token',
                secret: 'invented-secret',
                remoteip: '192.0.2.1',
            }),
        );
    });

    it.each([
        ['refused by Cloudflare', { ...RIGHT, success: false }],
        ['another host', { ...RIGHT, hostname: 'other.example.test' }],
        ['another form', { ...RIGHT, action: HumanAction.Review }],
        [
            'a testing key on the live shop',
            { metadata: { result_with_testing_key: true }, success: true },
        ],
    ])('refuses: %s', async (_case, said) => {
        answer(said);
        await expect(check()).resolves.toBe(HumanState.Refused);
    });

    it('takes a testing key outside the live shop', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        answer({
            metadata: { result_with_testing_key: true },
            success: true,
        });
        await expect(check()).resolves.toBe(HumanState.Passed);
    });

    it('refuses without a token and asks nobody', async () => {
        await expect(check(null)).resolves.toBe(HumanState.Refused);
        expect(ask).not.toHaveBeenCalled();
    });

    it.each([
        ['an empty token', ''],
        ['a token too long', 'a'.repeat(2049)],
    ])('refuses %s and asks nobody', async (_case, token) => {
        await expect(check(token)).resolves.toBe(HumanState.Refused);
        expect(ask).not.toHaveBeenCalled();
    });

    it.each([
        [
            'a bad request',
            Response.json(
                {
                    'error-codes': ['bad-request'],
                    success: false,
                },
                { status: 400 },
            ),
        ],
        ['a refusal without JSON', new Response('<html>', { status: 400 })],
    ])('refuses, never lets through: %s', async (_case, said) => {
        ask.mockResolvedValue(said);
        await expect(check()).resolves.toBe(HumanState.Refused);
    });

    it.each([
        ['no answer', () => ask.mockRejectedValue(new TypeError('no'))],
        ['no JSON', () => ask.mockResolvedValue(new Response('<html>'))],
        [
            'a wrong secret',
            () =>
                answer({
                    'error-codes': ['invalid-input-secret'],
                    success: false,
                }),
        ],
    ])('tells apart and reports: %s', async (_case, arrange) => {
        arrange();
        await expect(check()).resolves.toBe(HumanState.Unreachable);
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('is off without keys', async () => {
        settings.TURNSTILE_SECRET_KEY = undefined;
        expect(humanCheckSiteKey()).toBeNull();
        await expect(check(null)).resolves.toBe(HumanState.NotAsked);
    });

    it('is off where nothing may leave the shop', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(humanCheckSiteKey()).toBeNull();
        await expect(check(null)).resolves.toBe(HumanState.NotAsked);
    });
});
