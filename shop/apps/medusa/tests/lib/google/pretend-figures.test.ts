import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { analyticsSource } from '~/workflows/reports/read/google/analytics';
import { profileSource } from '~/workflows/reports/read/google/profile';
import { searchSource } from '~/workflows/reports/read/google/search';

import {
    CLIENT,
    keysOf,
    pretendEnvironment,
    settingsOf,
} from './pretend-connection.ts';

const calls = vi.hoisted(() => ({ readKey: vi.fn(), readSettings: vi.fn() }));

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));

const TODAY = '2027-01-09';
const send = vi.fn<typeof fetch>();

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date(`${TODAY}T12:00:00.000Z`),
        toFake: ['Date'],
    });
    vi.stubEnv('SHOP_MODE', 'local');
    vi.stubGlobal('fetch', send);
    calls.readKey.mockImplementation(
        keysOf({ clientSecret: CLIENT.clientSecret, refreshToken: 'refresh' }),
    );
    calls.readSettings.mockResolvedValue({
        ...settingsOf(['analytics', 'business_profile', 'search_console']),
        analyticsPropertyId: '1',
        locationId: '1',
        searchConsoleSite: 'sc-domain:example.test',
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('the figures of the pretend Google', () => {
    it.each([
        [analyticsSource, '2027-01-08'],
        [searchSource, '2027-01-07'],
        [profileSource, '2027-01-06'],
    ])('fill every line of $title', async (source, lastDay) => {
        expect(await source.readLastDay(TODAY)).toBe(lastDay);
        const { figures } = await source.readFigures({
            from: lastDay,
            to: lastDay,
        });
        expect(figures.length).toBeGreaterThan(1);
        expect(figures.every(({ value }) => value > 0)).toBe(true);
        expect(send).not.toHaveBeenCalled();
    });
});
