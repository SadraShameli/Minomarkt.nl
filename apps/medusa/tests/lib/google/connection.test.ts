import { KeyFault } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    connectionState,
    fingerprintOfClient,
    reportConnection,
    saveConnection,
} from '~/lib/google/connection';
import { permissionsIn } from '~/lib/google/permissions';
import type { SettingChange, SystemService } from '~/modules/system/service';

import {
    CLIENT,
    keysOf,
    pretendEnvironment,
    settingsOf,
} from './pretend-connection';

const calls = vi.hoisted(() => ({
    raiseAlert: vi.fn(),
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('@medusajs/framework', () => ({ container: {} }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: calls.raiseAlert }),
}));
vi.mock('~/modules/system/settings/change', () => ({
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
        const changeSetting = vi.fn<(change: SettingChange) => unknown>();
        await saveConnection({ changeSetting } as unknown as SystemService, {
            fingerprint: 'print',
            given: ['analytics'],
            person: 'staff_1',
            refreshToken: 'refresh',
        });
        const [saved] = changeSetting.mock.calls[0] ?? [];
        expect(saved?.change({ menuEnabled: false })).toEqual({
            menuEnabled: false,
            permissions: { fingerprint: 'print', given: ['analytics'] },
        });
        expect(saved?.encryptedKeys).toEqual({ refreshToken: 'encrypted' });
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

it('reports an alert about Google that was not queued', async () => {
    const fault = new Error('no table');
    calls.raiseAlert.mockRejectedValue(fault);
    await reportConnection(KeyFault.Refused);
    expect(captureError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ cause: fault }),
        { tag: 'google' },
    );
});
