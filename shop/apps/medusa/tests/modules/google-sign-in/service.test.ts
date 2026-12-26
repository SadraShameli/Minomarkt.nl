import type {
    AuthIdentityProviderService,
    Logger,
} from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GoogleSignInService } from '../../../src/modules/google-sign-in/service.ts';

const calls = vi.hoisted(() => ({ readKey: vi.fn(), readSettings: vi.fn() }));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://example.test' }),
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => calls);

const identities = {
    create: vi.fn(),
    getState: vi.fn(),
    retrieve: vi.fn(),
    setState: vi.fn(),
    update: vi.fn(),
} satisfies AuthIdentityProviderService;

const provider = new GoogleSignInService(
    { logger: {} as unknown as Logger },
    {},
);

async function addressOfGoogle(input: object = {}) {
    const { location } = await provider.authenticate(input, identities);
    return new URL(location ?? '').searchParams;
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({ customerClientId: 'client-one' });
    calls.readKey.mockResolvedValue({ ok: true, value: 'invented-secret' });
});

describe('going to Google', () => {
    it('comes back at our own page, whatever was asked', async () => {
        const asked = await addressOfGoogle({
            body: { callback_url: 'https://evil.example.test/' },
        });
        expect(asked.get('redirect_uri')).toBe(
            'https://example.test/account/google/',
        );
        expect(asked.get('client_id')).toBe('client-one');
        expect(asked.get('state')).toMatch(/^[a-f0-9]{64}$/);
    });

    it('follows a new key without a restart', async () => {
        await addressOfGoogle();
        calls.readSettings.mockResolvedValue({
            customerClientId: 'client-two',
        });
        expect((await addressOfGoogle()).get('client_id')).toBe('client-two');
    });

    it.each([
        ['no client', { customerClientId: '' }, { ok: true, value: 'x' }],
        [
            'no secret',
            { customerClientId: 'client-one' },
            { ok: false, reason: 'missing' },
        ],
    ])('does not start with %s', async (_, settings, key) => {
        calls.readSettings.mockResolvedValue(settings);
        calls.readKey.mockResolvedValue(key);
        await expect(provider.authenticate({}, identities)).rejects.toThrow(
            'no keys',
        );
    });
});
