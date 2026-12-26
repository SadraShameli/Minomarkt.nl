import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    connectionState,
    fingerprintOfClient,
    saveConnection,
} from '../../../src/lib/google/connection.ts';
import { permissionsIn } from '../../../src/lib/google/permissions.ts';
import type { SystemService } from '../../../src/modules/system/service.ts';
import {
    CLIENT,
    keysOf,
    pretendEnvironment,
    settingsOf,
} from './pretend-connection.ts';

const calls = vi.hoisted(() => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));
vi.mock('../../../src/modules/system/settings/change.ts', () => ({
    encryptKeys: (keys: Record<string, string>) =>
        Object.fromEntries(
            Object.keys(keys).map((name) => [name, 'encrypted']),
        ),
}));

const KEYS = { clientSecret: CLIENT.clientSecret, refreshToken: 'refresh' };

beforeEach(() => {
    vi.resetAllMocks();
    calls.readKey.mockImplementation(keysOf(KEYS));
});

async function statesWith(settings: object): Promise<string[]> {
    calls.readSettings.mockResolvedValue(settings);
    return Object.values((await connectionState()).permissions);
}

describe('the state of each permission', () => {
    it('is apart for each of the four', async () => {
        calls.readSettings.mockResolvedValue(
            settingsOf(['analytics', 'merchant_center']),
        );
        expect(await connectionState()).toEqual({
            hasClient: true,
            permissions: {
                analytics: 'works',
                business_profile: 'missing',
                merchant_center: 'works',
                search_console: 'missing',
            },
            returnAddress:
                'https://dashboard.example.test/admin/shop/google/callback',
        });
    });

    it('is never, before the first connection', async () => {
        const states = await statesWith(settingsOf([], ''));
        expect(new Set(states)).toEqual(new Set(['never']));
    });

    it.each([
        ['Google ended it', settingsOf([])],
        ['the client changed', settingsOf(['analytics'], 'another')],
    ])('is ended when %s', async (_name, settings) => {
        const states = await statesWith(settings);
        expect(new Set(states)).toEqual(new Set(['ended']));
    });

    it('is ended without a readable token', async () => {
        calls.readKey.mockImplementation(
            keysOf({ clientSecret: CLIENT.clientSecret }),
        );
        const states = await statesWith(settingsOf(['analytics']));
        expect(new Set(states)).toEqual(new Set(['ended']));
    });
});

describe('the stored connection', () => {
    it('belongs to one client at one address', () => {
        const own = fingerprintOfClient(CLIENT);
        expect(own).not.toContain(CLIENT.clientSecret);
        expect(
            fingerprintOfClient({ ...CLIENT, clientSecret: 'other' }),
        ).not.toBe(own);
    });

    it('keeps the other settings and encrypts the token', async () => {
        const changeSetting = vi.fn();
        await saveConnection({ changeSetting } as unknown as SystemService, {
            fingerprint: 'print',
            given: ['analytics'],
            person: 'staff_1',
            refreshToken: 'refresh',
        });
        const [saved] = changeSetting.mock.calls[0] ?? [];
        expect(saved.change({ menuEnabled: false })).toEqual({
            menuEnabled: false,
            permissions: { fingerprint: 'print', given: ['analytics'] },
        });
        expect(saved.encryptedKeys).toEqual({ refreshToken: 'encrypted' });
    });

    it('reads the permissions that Google really gave', () => {
        expect(
            permissionsIn(
                'openid https://www.googleapis.com/auth/content ' +
                    'https://www.googleapis.com/auth/business.manage',
            ),
        ).toEqual(['business_profile', 'merchant_center']);
    });
});
