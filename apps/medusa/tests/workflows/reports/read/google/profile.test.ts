import type { Day } from '@minomarkt/shared/shapes/basics';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { profileSource } from '~/workflows/reports/read/google/profile';
import { unavailableBlock } from '~/workflows/reports/read/google/source';

const { googleClient, readSettings, request } = vi.hoisted(() => ({
    googleClient: vi.fn(),
    readSettings: vi.fn(),
    request: vi.fn<(options: { url: string }) => unknown>(),
}));

vi.mock('~/lib/google/client', async (original) => ({
    ...(await original<object>()),
    googleClient,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

const WEEK = { from: '2027-01-04', to: '2027-01-06' };

function answerWith(
    metrics: Readonly<Record<string, Readonly<Record<Day, string | null>>>>,
): void {
    request.mockResolvedValue({
        data: {
            multiDailyMetricTimeSeries: [
                {
                    dailyMetricTimeSeries: Object.entries(metrics).map(
                        ([dailyMetric, days]) => ({
                            dailyMetric,
                            timeSeries: {
                                datedValues: Object.entries(days).map(
                                    ([date, value]) => {
                                        const [year, month, day] = date
                                            .split('-')
                                            .map(Number);
                                        return {
                                            date: { day, month, year },
                                            ...(value !== null && { value }),
                                        };
                                    },
                                ),
                            },
                        }),
                    ),
                },
            ],
        },
        status: 200,
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    readSettings.mockResolvedValue({ locationId: '1' });
    googleClient.mockResolvedValue({ request });
});

describe('the figures of the business profile', () => {
    it('are complete until the newest day with a value', async () => {
        answerWith({
            CALL_CLICKS: { '2027-01-06': '2', '2027-01-07': null },
        });
        expect(await profileSource.readLastDay('2027-01-09')).toBe(
            '2027-01-06',
        );
        const { url = '' } = request.mock.calls[0]?.[0] ?? {};
        const asked = new URL(url).searchParams;
        expect(asked.getAll('dailyMetrics')).toHaveLength(7);
        expect(asked.get('dailyRange.startDate.year')).toBe('2026');
        expect(asked.get('dailyRange.startDate.day')).toBe('26');
        expect(asked.get('dailyRange.endDate.day')).toBe('8');
    });

    it('add the four kinds of views', async () => {
        const days = {
            '2027-01-04': '1',
            '2027-01-05': '1',
            '2027-01-06': '1',
        };
        answerWith({
            BUSINESS_IMPRESSIONS_DESKTOP_MAPS: days,
            BUSINESS_IMPRESSIONS_DESKTOP_SEARCH: days,
            BUSINESS_IMPRESSIONS_MOBILE_MAPS: days,
            BUSINESS_IMPRESSIONS_MOBILE_SEARCH: days,
            WEBSITE_CLICKS: { '2027-01-05': '4' },
        });
        const { figures } = await profileSource.readFigures(WEEK);
        expect(figures.map(({ value }) => value)).toEqual([12, 0, 0, 4]);
    });

    it('wait for a week with a missing day', async () => {
        answerWith({ CALL_CLICKS: { '2027-01-04': '1', '2027-01-06': '1' } });
        const error: unknown = await profileSource
            .readFigures(WEEK)
            .catch((error: unknown) => error);
        expect(unavailableBlock(profileSource, error)).toMatchObject({
            text: 'Niet beschikbaar. Nog niet volledig.',
        });
    });
});
