import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { encryptText } from '~/modules/system/settings/cipher';
import {
    forgetSettings,
    readKey,
    readSettings,
} from '~/modules/system/settings/read';
import type { SettingRow } from '~/modules/system/settings/row';

const MAIN_KEY = 'invented-settings-key-for-the-tests-only';
const OTHER_KEY = 'another-invented-settings-key-for-the-tests';

const { destroy, forNobody, readRows, run, shared, state } = vi.hoisted(() => ({
    destroy: vi.fn(async () => undefined),
    forNobody: vi.fn((work: () => unknown) => work()),
    readRows: vi.fn(),
    run: vi.fn<(scope: unknown, about: { service: string }) => unknown>(),
    shared: { name: 'the pool of Medusa' },
    state: { isMedusaReady: true },
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SETTINGS_KEY: MAIN_KEY }),
}));

vi.mock('~/modules/system/settings/row', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    openConnection: () => ({ destroy }),
    readRows,
}));

vi.mock('~/workflows/settings/report-unreadable-key', () => ({
    reportUnreadableKey: run,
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
    readRows.mockImplementation(
        async (_connection, groups: readonly SettingGroup[]) =>
            new Map(
                groups.flatMap((group) => {
                    const row = rows[group];
                    return row
                        ? [
                              [
                                  group,
                                  { content: {}, encrypted_keys: null, ...row },
                              ],
                          ]
                        : [];
                }),
            ),
    );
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
    it('never keeps a value that was read before the last change', async () => {
        const { promise, resolve } =
            Promise.withResolvers<ReadonlyMap<string, unknown>>();
        readRows.mockReturnValueOnce(promise);
        const early = readSettings('pickup');
        await vi.waitFor(() => {
            expect(readRows).toHaveBeenCalledTimes(1);
        });
        store({ pickup: { content: { slotMinutes: 30 } } });
        forgetSettings('pickup');
        resolve(new Map());
        expect(await early).toMatchObject({ slotMinutes: 15 });
        expect(await readSettings('pickup')).toMatchObject({ slotMinutes: 30 });
    });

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
        expect(readRows).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        await readSettings('reviews');
        expect(readRows).toHaveBeenCalledTimes(2);
    });

    it('asks once for readers at the same moment', async () => {
        await Promise.all([
            readSettings('company'),
            readSettings('company'),
            readSettings('company', { fresh: true }),
        ]);
        expect(readRows).toHaveBeenCalledExactlyOnceWith(shared, ['company']);
        expect(forNobody).toHaveBeenCalledOnce();
    });

    it('asks groups and keys of the same moment in one question', async () => {
        store({
            company: { content: {} },
            keys: { encrypted_keys: { mollieKey: encryptText('one') } },
        });
        const [, key] = await Promise.all([
            readSettings('company', { fresh: true }),
            readKey('keys', 'mollieKey'),
            readSettings('keys', { fresh: true }),
        ]);
        expect(key).toEqual({ ok: true, value: 'one' });
        expect(readRows).toHaveBeenCalledExactlyOnceWith(shared, [
            'company',
            'keys',
        ]);
    });

    it('never answers with a question that already left', async () => {
        const leaving = Promise.withResolvers<ReadonlyMap<string, unknown>>();
        readRows.mockReturnValueOnce(leaving.promise);
        const before = readSettings('pickup', { fresh: true });
        await vi.waitFor(() => expect(readRows).toHaveBeenCalledOnce());
        store({ pickup: { content: { daysAhead: 3 } } });
        expect(await readSettings('pickup', { fresh: true })).toMatchObject({
            daysAhead: 3,
        });
        leaving.resolve(new Map());
        expect(await before).toMatchObject({ daysAhead: 7 });
    });

    it('keeps a wrong row to its own group', async () => {
        readRows.mockResolvedValueOnce(new Map([['hours', { content: 1 }]]));
        const [hours, points] = await Promise.allSettled([
            readSettings('hours', { fresh: true }),
            readSettings('points', { fresh: true }),
        ]);
        expect(hours.status).toBe('rejected');
        expect(points.status).toBe('fulfilled');
    });

    it('asks again after a reading that failed', async () => {
        readRows.mockRejectedValueOnce(new Error('No connection'));
        await expect(readSettings('hours')).rejects.toThrow();
        expect(await readSettings('hours')).toBeDefined();
    });

    it('reads again when asked, and after a save', async () => {
        await readSettings('points');
        await readSettings('points', { fresh: true });
        forgetSettings('points');
        await readSettings('points');
        expect(readRows).toHaveBeenCalledTimes(3);
    });
});

describe('the connection', () => {
    it('is the one of Medusa, so nobody waits for a small own pool', async () => {
        await readSettings('welcome', { fresh: true });
        expect(readRows).toHaveBeenCalledExactlyOnceWith(shared, ['welcome']);
    });

    it('is an own one before Medusa has started', async () => {
        state.isMedusaReady = false;
        await readSettings('welcome', { fresh: true });
        expect(readRows).toHaveBeenCalledExactlyOnceWith({ destroy }, [
            'welcome',
        ]);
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
        expect(run.mock.calls.map(([, { service }]) => service)).toEqual([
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
