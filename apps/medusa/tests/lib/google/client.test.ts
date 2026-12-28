import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import { askGoogle, googleClient } from '~/lib/google/client';
import { readGoogleFault } from '~/lib/google/errors';
import type { SettingChange } from '~/modules/system/service';

import {
    CLIENT,
    keysOf,
    pretendEnvironment,
    settingsOf,
} from './pretend-connection';

const place: { GOOGLE_API_ROOT?: string } = vi.hoisted(() => ({}));
const calls = vi.hoisted(() => ({
    captureError: vi.fn<(error: Error) => void>(),
    changeSetting: vi.fn<(change: SettingChange) => unknown>(),
    raiseAlert: vi.fn<(options: { input: { subject: unknown } }) => unknown>(),
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: calls.captureError,
}));
vi.mock('@medusajs/framework', () => ({
    container: { resolve: () => ({ changeSetting: calls.changeSetting }) },
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({ ...pretendEnvironment, ...place }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: calls.raiseAlert }),
}));

const ADDRESS = 'https://mybusiness.googleapis.com/v4/example';
const send = vi.fn<typeof fetch>();
let turn = 0;
let refreshToken = '';

function answer(status: number, body: object): Response {
    return Response.json(body, { status });
}

function signedIn(): void {
    send.mockResolvedValueOnce(
        answer(200, { access_token: 'access', expires_in: 3600 }),
    );
}

async function faultOf(work: Promise<unknown>) {
    return readGoogleFault(await work.catch((error: unknown) => error));
}

beforeEach(() => {
    vi.resetAllMocks();
    delete place.GOOGLE_API_ROOT;
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubGlobal('fetch', send);
    turn += 1;
    refreshToken = `refresh-${turn}`;
    calls.readSettings.mockResolvedValue(settingsOf(['business_profile']));
    calls.readKey.mockImplementation(
        keysOf({ clientSecret: CLIENT.clientSecret, refreshToken }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('the way to Google', () => {
    it.each(['local', 'test'])('refuses in %s without a key', async (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        const fault = await faultOf(googleClient('business_profile'));
        expect(fault?.fault).toBe('held_back');
        expect(calls.readKey).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });

    it('stays on this computer in the local shop', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        place.GOOGLE_API_ROOT = 'http://localhost:5002/google';
        signedIn();
        await googleClient('business_profile');
        const [asked] = send.mock.calls[0] ?? [];
        expect(asked instanceof Request && asked.url).toBe(
            'http://localhost:5002/google/oauth2.googleapis.com/token',
        );
    });

    it('refuses a permission that was left out, without an alert', async () => {
        const fault = await faultOf(googleClient('merchant_center'));
        expect(fault?.fault).toBe('permission_missing');
        expect(send).not.toHaveBeenCalled();
        expect(calls.raiseAlert).not.toHaveBeenCalled();
    });

    it('refuses a changed client and tells staff', async () => {
        calls.readSettings.mockResolvedValue(
            settingsOf(['business_profile'], 'of another client'),
        );
        const fault = await faultOf(googleClient('business_profile'));
        expect(fault?.fault).toBe('client_changed');
        expect(send).not.toHaveBeenCalled();
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                kind: 'keys_unreadable',
                values: { fault: 'permission_gone', service: 'google' },
            }) as unknown,
        });
    });

    it('names one alert for one connection, on every day', async () => {
        const settings = settingsOf([]);
        calls.readSettings.mockResolvedValue(settings);
        const subjectOnDay = async (day: string) => {
            vi.useFakeTimers({ now: new Date(day), toFake: ['Date'] });
            await faultOf(googleClient('business_profile'));
            vi.useRealTimers();
            return calls.raiseAlert.mock.lastCall?.[0].input.subject;
        };
        const first = await subjectOnDay('2027-01-09');
        expect(await subjectOnDay('2027-01-10')).toEqual(first);
        calls.readKey.mockImplementation(
            keysOf({ clientSecret: 'secret', refreshToken: 'newer' }),
        );
        expect(await subjectOnDay('2027-01-11')).not.toEqual(first);
    });

    it('signs in once for several calls', async () => {
        signedIn();
        await googleClient('business_profile');
        await googleClient('business_profile');
        expect(send).toHaveBeenCalledOnce();
    });

    it('ends the connection when Google ended it', async () => {
        send.mockResolvedValueOnce(answer(400, { error: 'invalid_grant' }));
        const fault = await faultOf(googleClient('business_profile'));
        expect(fault).toMatchObject({ fault: 'ended', status: 400 });
        const [change] = calls.changeSetting.mock.calls[0] ?? [];
        expect(
            change?.change(settingsOf(['business_profile'], 'kept')),
        ).toMatchObject({ permissions: { fingerprint: 'kept', given: [] } });
        expect(calls.raiseAlert).toHaveBeenCalledOnce();
    });

    it('leaves a newer connection alone', async () => {
        send.mockImplementationOnce(async () => {
            calls.readKey.mockImplementation(
                keysOf({ clientSecret: 'secret', refreshToken: 'newer' }),
            );
            return answer(400, { error: 'invalid_grant' });
        });
        await faultOf(googleClient('business_profile'));
        expect(calls.changeSetting).not.toHaveBeenCalled();
    });

    it.each([
        [401, 'refused'],
        [403, 'refused'],
        [429, 'busy'],
        [500, 'busy'],
    ])('answers %i with %s and none of its texts', async (status, name) => {
        signedIn();
        const client = await googleClient('business_profile');
        send.mockResolvedValue(
            answer(status, { error: { message: 'text of Google' } }),
        );
        const error: unknown = await askGoogle(client, {
            action: 'read_menu',
            shape: z.object({}),
            url: ADDRESS,
        }).catch((error: unknown) => error);
        expect(readGoogleFault(error)).toEqual({
            action: 'read_menu',
            fault: name,
            name: 'GoogleFault',
            status,
        });
        expect(Bun.inspect(error)).not.toMatch(/text of Google|access/);
        expect(send).toHaveBeenCalledTimes(2);
    });

    it('knows no answer from a refusal, and a wrong shape from both', async () => {
        signedIn();
        const client = await googleClient('business_profile');
        const call = {
            action: 'read_menu',
            shape: z.object({ name: z.string() }),
            url: ADDRESS,
        };
        send.mockRejectedValueOnce(new Error('offline'));
        expect(await faultOf(askGoogle(client, call))).toMatchObject({
            fault: 'no_answer',
            status: null,
        });
        send.mockResolvedValueOnce(answer(200, { name: 1 }));
        expect(await faultOf(askGoogle(client, call))).toMatchObject({
            fault: 'wrong_answer',
            status: 200,
        });
    });

    it('names no token in the error it reports', async () => {
        send.mockResolvedValueOnce(answer(400, { error: 'invalid_grant' }));
        calls.raiseAlert.mockRejectedValueOnce(new Error(refreshToken));
        await faultOf(googleClient('business_profile'));
        const [[error] = []] = calls.captureError.mock.calls;
        expect(error?.message).toBe('The alert about Google was not queued');
    });
});
