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

import { analyticsSource } from '~/workflows/reports/read/google/analytics';
import { profileSource } from '~/workflows/reports/read/google/profile';
import { searchSource } from '~/workflows/reports/read/google/search';

import {
    CLIENT,
    keysOf,
    pretendEnvironment,
    settingsOf,
} from './pretend-connection';

const calls = vi.hoisted(() => ({ readKey: vi.fn(), readSettings: vi.fn() }));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        ...pretendEnvironment,
        ...outsideSettings(outside.address),
    }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readKey: calls.readKey,
    readSettings: calls.readSettings,
}));

const TODAY = '2027-01-09';
const outside = startOutside({ port: 0, redisAddress: '' });

afterAll(() => outside.stop());

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date(`${TODAY}T12:00:00.000Z`),
        toFake: ['Date'],
    });
    vi.stubEnv('SHOP_MODE', 'local');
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
    });
});
