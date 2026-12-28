import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { Role } from '@minomarkt/shared/values/people';
import { startOutside } from '@minomarkt/tests/fakes/outside/server';
import { outsideSettings } from '@minomarkt/tests/fakes/outside/settings';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SettingChange } from '~/modules/system/service';
import {
    finishConnection,
    type GoogleReturn,
} from '~/workflows/google/finish-google-connection';
import { startGoogleConnection } from '~/workflows/google/start-google-connection';

const KEY = 'invented-key-with-enough-characters';
const TEN_MINUTES = 10 * 60_000;

const { calls, redis, rows } = vi.hoisted(() => {
    const kept = new Map<string, { ends: number; value: string }>();
    return {
        calls: {
            captureError: vi.fn(),
            changeSetting: vi.fn<(change: SettingChange) => unknown>(),
            logAction: vi.fn(),
            readKey: vi.fn(),
            readSettings: vi.fn(),
            undoSettingChange: vi.fn(),
            writeLog: vi.fn(),
            writeRefused: vi.fn(),
        },
        redis: {
            del: async (key: string) => Number(kept.delete(key)),
            getdel: async (key: string) => {
                const row = kept.get(key);
                kept.delete(key);
                return row && row.ends > Date.now() ? row.value : null;
            },
            set: async (
                key: string,
                value: string,
                _ends: string,
                seconds: number,
            ) => {
                kept.set(key, { ends: Date.now() + seconds * 1000, value });
            },
        },
        rows: kept,
    };
});

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: calls.captureError,
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        DASHBOARD_ADDRESS: 'https://dashboard.example.test',
        SETTINGS_KEY: KEY,
        ...(process.env.SHOP_MODE === 'local' &&
            outsideSettings(outside.address)),
    }),
}));
vi.mock('~/lib/redis', () => ({
    withRedis: (work: (client: typeof redis) => Promise<unknown>) =>
        work(redis),
}));
vi.mock('~/modules/staff/access/log', async (original) => ({
    ...(await original<object>()),
    writeLog: calls.writeLog,
    writeRefused: calls.writeRefused,
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/access/log-action', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

const owner = {
    email: 'owner@example.test',
    id: 'staff_1',
    name: 'Invented Owner',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_1',
};
const outside = startOutside({ port: 0, redisAddress: '' });
const scope = createMedusaContainer();
scope.register(
    SYSTEM_MODULE,
    asValue({
        changeSetting: calls.changeSetting,
        undoSettingChange: calls.undoSettingChange,
    }),
);

function useSecret(value: string): void {
    calls.readKey.mockResolvedValue({ ok: true, value });
}

async function askGoogle(): Promise<URL> {
    const { result } = await startGoogleConnection(scope).run({
        input: { person: owner, sessionId: 'session' },
    });
    return new URL(result.address);
}

async function start(): Promise<URL> {
    const answer = await fetch(await askGoogle(), { redirect: 'manual' });
    return new URL(answer.headers.get('location') ?? '');
}

function finish(address: URL, values: Partial<GoogleReturn> = {}) {
    return finishConnection(scope, {
        code: address.searchParams.get('code'),
        person: owner,
        sessionId: 'session',
        state: address.searchParams.get('state') ?? '',
        ...values,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date('2027-01-09T12:00:00.000Z'),
        toFake: ['Date'],
    });
    vi.stubEnv('SHOP_MODE', 'local');
    rows.clear();
    useSecret('secret');
    calls.readSettings.mockResolvedValue({ clientId: 'client' });
    calls.changeSetting.mockResolvedValue({
        outcome: 'saved',
        previous: null,
        version: 'setver_1',
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

afterAll(() => outside.stop());

describe('connecting Google', () => {
    it('saves the connection and writes it down', async () => {
        expect(await finish(await start())).toBe('connected');
        const [saved] = calls.changeSetting.mock.calls[0] ?? [];
        expect(saved?.person).toBe('staff_1');
        expect(saved?.change({})).toHaveProperty('permissions.given.length', 4);
        expect(JSON.stringify(saved?.encryptedKeys)).not.toContain('pretend');
        expect(calls.logAction).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                action: 'google.connect',
                result: 'done',
            }),
        );
    });

    it('saves a permission that was left out as missing', async () => {
        const address = await start();
        await finish(address, { code: 'pretend~merchant_center' });
        const [saved] = calls.changeSetting.mock.calls[0] ?? [];
        expect(saved?.change({})).toHaveProperty('permissions.given', [
            'business_profile',
            'analytics',
            'search_console',
        ]);
    });

    it('keeps only hashes of the state and the session', async () => {
        const state = (await start()).searchParams.get('state');
        const kept = JSON.stringify([...rows]);
        expect(state).toBeTruthy();
        expect(kept).not.toContain(state);
        expect(kept).not.toContain('"session"');
    });

    it('uses an answer once', async () => {
        const address = await start();
        await finish(address);
        expect(await finish(address)).toBe('link_unknown');
        expect(calls.changeSetting).toHaveBeenCalledOnce();
        expect(calls.writeRefused).toHaveBeenCalledOnce();
    });

    it.each([
        ['another browser', { sessionId: 'other' }],
        ['another person', { person: { ...owner, id: 'staff_2' } }],
        ['another state', { state: 'other' }],
    ])('refuses %s', async (_name, values) => {
        expect(await finish(await start(), values)).toBe('link_unknown');
        expect(calls.changeSetting).not.toHaveBeenCalled();
    });

    it('refuses an answer after 11 minutes', async () => {
        const address = await start();
        vi.setSystemTime(Date.now() + TEN_MINUTES + 60_000);
        expect(await finish(address)).toBe('link_unknown');
    });

    it('refuses an answer for a client that changed', async () => {
        const address = await start();
        useSecret('another secret');
        expect(await finish(address)).toBe('link_unknown');
        expect(calls.changeSetting).not.toHaveBeenCalled();
    });

    it('knows when the owner said no at Google', async () => {
        const address = await start();
        expect(await finish(address, { code: null })).toBe('cancelled');
        expect(await finish(address)).toBe('link_unknown');
    });
});

describe('connecting in the test shop', () => {
    const send = vi.fn<typeof fetch>();

    beforeEach(() => {
        vi.stubEnv('SHOP_MODE', 'test');
        vi.stubGlobal('fetch', send);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('goes to Google with a state and a proof of the code', async () => {
        const address = await askGoogle();
        expect(address.origin).toBe('https://accounts.google.com');
        expect(Object.fromEntries(address.searchParams)).toMatchObject({
            access_type: 'offline',
            code_challenge_method: 'S256',
            prompt: 'consent',
            redirect_uri:
                'https://dashboard.example.test/admin/shop/google/callback',
        });
        expect(address.searchParams.get('scope')?.split(' ')).toHaveLength(4);
    });

    it('saves nothing without a lasting token', async () => {
        const address = await askGoogle();
        send.mockResolvedValueOnce(
            Response.json({
                access_token: 'access',
                scope: 'https://www.googleapis.com/auth/content',
            }),
        );
        expect(await finish(address, { code: 'code' })).toBe('failed');
        expect(calls.changeSetting).not.toHaveBeenCalled();
        expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ result: 'failed' }),
        );
    });
});
