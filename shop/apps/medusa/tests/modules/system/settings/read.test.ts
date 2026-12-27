import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { encryptText } from '../../../../src/modules/system/settings/cipher.ts';
import {
    forgetSettings,
    readKey,
    readSettings,
} from '../../../../src/modules/system/settings/read.ts';
import {
    readKeyAtStart,
    readSettingsAtStart,
} from '../../../../src/modules/system/settings/read-at-start.ts';
import type { SettingRow } from '../../../../src/modules/system/settings/row.ts';

const MAIN_KEY = 'invented-settings-key-for-the-tests-only';
const OTHER_KEY = 'another-invented-settings-key-for-the-tests';

const { destroy, readRow, run, shared, state } = vi.hoisted(() => ({
    destroy: vi.fn(async () => {}),
    readRow: vi.fn(),
    run: vi.fn(),
    shared: { name: 'the pool of Medusa' },
    state: { isMedusaReady: true },
}));

vi.mock('../../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SETTINGS_KEY: MAIN_KEY }),
}));

vi.mock(
    '../../../../src/modules/system/settings/row.ts',
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        openConnection: () => ({ destroy }),
        readRow,
    }),
);

vi.mock('../../../../src/workflows/settings/report-unreadable-key.ts', () => ({
    reportUnreadableKey: () => ({ run }),
}));

vi.mock('@medusajs/framework', () => ({
    container: {
        hasRegistration: () => state.isMedusaReady,
        resolve: () => shared,
    },
}));

vi.mock('@medusajs/framework/logger', () => ({
    logger: { error: vi.fn() },
}));

let day = 0;

function store(rows: Partial<Record<SettingGroup, Partial<SettingRow>>>): void {
    readRow.mockImplementation(async (_connection, group: SettingGroup) => {
        const row = rows[group];
        return row ? { content: {}, encrypted_keys: null, ...row } : null;
    });
}

beforeEach(() => {
    day += 1;
    vi.useFakeTimers({
        now: new Date(Date.UTC(2027, 0, day, 12)),
        toFake: ['Date'],
    });
    vi.clearAllMocks();
    run.mockResolvedValue({});
    state.isMedusaReady = true;
    store({});
});

afterEach(() => {
    vi.useRealTimers();
});

describe('reading a group', () => {
    it('gives the start values when nothing is saved', async () => {
        expect(await readSettings('pickup')).toMatchObject({
            slotMinutes: 15,
            daysAhead: 7,
        });
    });

    it('fills a missing field and leaves an unknown one out', async () => {
        store({ pickup: { content: { daysAhead: 3, oldField: 'gone' } } });
        const pickup = await readSettings('pickup', { fresh: true });
        expect(pickup).toMatchObject({ daysAhead: 3, slotMinutes: 15 });
        expect(pickup).not.toHaveProperty('oldField');
    });

    it('stops at a wrong value instead of using the start value', async () => {
        store({ ordering: { content: { enabled: 'no' } } });
        await expect(
            readSettings('ordering', { fresh: true }),
        ).rejects.toThrow();
    });

    it('keeps a group for five seconds', async () => {
        await readSettings('reviews');
        vi.advanceTimersByTime(4999);
        await readSettings('reviews');
        expect(readRow).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        await readSettings('reviews');
        expect(readRow).toHaveBeenCalledTimes(2);
    });

    it('reads again when asked, and after a save', async () => {
        await readSettings('points');
        await readSettings('points', { fresh: true });
        forgetSettings('points');
        await readSettings('points');
        expect(readRow).toHaveBeenCalledTimes(3);
    });
});

describe('the connection', () => {
    it('is the one of Medusa, so nobody waits for a small own pool', async () => {
        await readSettings('welcome', { fresh: true });
        expect(readRow).toHaveBeenCalledExactlyOnceWith(shared, 'welcome');
    });

    it('is an own one before Medusa has started', async () => {
        state.isMedusaReady = false;
        await readSettings('welcome', { fresh: true });
        expect(readRow).toHaveBeenCalledExactlyOnceWith(
            { destroy },
            'welcome',
        );
    });
});

describe('reading a key', () => {
    it('opens the key and reads it anew each time', async () => {
        store({ search: { encrypted_keys: { writeKey: encryptText('one') } } });
        expect(await readKey('search', 'writeKey')).toEqual({
            ok: true,
            value: 'one',
        });
        store({ search: { encrypted_keys: { writeKey: encryptText('two') } } });
        expect(await readKey('search', 'writeKey')).toEqual({
            ok: true,
            value: 'two',
        });
    });

    it.each([[null], [{}], [{ mollieKey: '' }]])(
        'calls %j missing, without an alert',
        async (keys) => {
            store({ keys: { encrypted_keys: keys } });
            expect(await readKey('keys', 'mollieKey')).toEqual({
                ok: false,
                reason: 'missing',
            });
            expect(run).not.toHaveBeenCalled();
        },
    );

    it.each([
        ['another main key', () => encryptText('secret', OTHER_KEY)],
        ['a wrong form', () => 'secret'],
        ['a changed text', () => `${encryptText('secret')}AAAA`],
    ])('calls a key with %s unreadable', async (_fault, make) => {
        store({ keys: { encrypted_keys: { birdKey: make() } } });
        expect(await readKey('keys', 'birdKey')).toEqual({
            ok: false,
            reason: 'unreadable',
        });
        expect(run).toHaveBeenCalledOnce();
    });

    it('raises one alert per service and day', async () => {
        store({
            keys: {
                encrypted_keys: {
                    lettermintKey: 'broken',
                    lettermintTeamKey: 'broken',
                    mollieKey: 'broken',
                },
            },
        });
        await readKey('keys', 'lettermintKey');
        await readKey('keys', 'lettermintKey');
        await readKey('keys', 'lettermintTeamKey');
        await readKey('keys', 'mollieKey');
        expect(run.mock.calls.map(([{ input }]) => input.service)).toEqual([
            'mail',
            'mollie',
        ]);
        vi.advanceTimersByTime(24 * 60 * 60 * 1000);
        await readKey('keys', 'lettermintKey');
        expect(run).toHaveBeenCalledTimes(3);
        day += 1;
    });

    it('answers also when the alert fails, and tries it again', async () => {
        store({ newsletter: { encrypted_keys: { brevoKey: 'broken' } } });
        run.mockRejectedValueOnce(new Error('invented fault'));
        const answer = { ok: false, reason: 'unreadable' };
        expect(await readKey('newsletter', 'brevoKey')).toEqual(answer);
        expect(await readKey('newsletter', 'brevoKey')).toEqual(answer);
        expect(run).toHaveBeenCalledTimes(2);
    });

    it('waits with the alert until Medusa has started', async () => {
        store({ google: { encrypted_keys: { refreshToken: 'broken' } } });
        state.isMedusaReady = false;
        await readKey('google', 'refreshToken');
        expect(run).not.toHaveBeenCalled();
        state.isMedusaReady = true;
        await readKey('google', 'refreshToken');
        expect(run).toHaveBeenCalledOnce();
    });
});

describe('reading before Medusa starts', () => {
    it('reads content and key and closes the connection', async () => {
        store({
            google: {
                content: { customerClientId: 'client.example.test' },
                encrypted_keys: { customerClientSecret: encryptText('secret') },
            },
        });
        expect(await readSettingsAtStart('google')).toMatchObject({
            customerClientId: 'client.example.test',
        });
        expect(await readKeyAtStart('google', 'customerClientSecret')).toEqual({
            ok: true,
            value: 'secret',
        });
        expect(destroy).toHaveBeenCalledTimes(2);
    });

    it('gives the start values in a database without tables', async () => {
        readRow.mockRejectedValue(
            Object.assign(new Error('no table'), { code: '42P01' }),
        );
        expect(await readSettingsAtStart('errors')).toMatchObject({
            enabled: true,
        });
    });

    it('stops when the database does not answer', async () => {
        readRow.mockRejectedValue(new Error('invented fault'));
        await expect(readSettingsAtStart('errors')).rejects.toThrow(
            'invented fault',
        );
        expect(destroy).toHaveBeenCalledOnce();
    });
});
