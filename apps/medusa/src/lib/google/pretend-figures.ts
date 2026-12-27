import { addDays, dayOf } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

const ANALYTICS_HOST = 'analyticsdata.googleapis.com';
const PROFILE_HOST = 'businessprofileperformance.googleapis.com';
const SEARCH_QUESTION = '/searchAnalytics/query';
const SEARCH_DAYS_LATE = 2;
const PROFILE_DAYS_LATE = 3;
const FEWEST = 10;

const Range = z.object({ endDate: Day, startDate: Day });

const AnalyticsQuestion = z.object({
    requests: z.tuple(
        [z.object({ dateRanges: z.tuple([Range]) })],
        z.unknown(),
    ),
});

const SearchQuestion = Range.extend({ dimensions: z.array(z.string()) });

const VISITS = [
    ['google', 'organic', '(organic)', 5],
    ['google', 'organic', 'gbp_voorbeeld', 3],
    ['thuisbezorgd.nl', 'referral', '(referral)', 2],
    ['(direct)', '(none)', '(direct)', 2],
    ['voorbeeld.test', 'referral', '(referral)', 1],
] as const;

const WORDS = [
    ['voorbeeld pizza', 4],
    ['voorbeeld kapsalon', 3],
    ['voorbeeld afhalen', 2],
] as const;

function daysOf({ endDate, startDate }: z.infer<typeof Range>): Day[] {
    const days: Day[] = [];
    for (let day = startDate; day <= endDate; day = addDays(day, 1)) {
        days.push(day);
    }
    return days;
}

function daysUntil(range: z.infer<typeof Range>, daysLate: number): Day[] {
    const last = addDays(dayOf(new Date()), -daysLate);
    return daysOf(range).filter((day) => day <= last);
}

function busyOn(day: Day): number {
    return FEWEST + (Number(day.replaceAll('-', '')) % FEWEST);
}

function busyIn(days: readonly Day[], times = 1): number {
    return days.reduce((total, day) => total + busyOn(day) * times, 0);
}

function answerAnalytics(body: unknown): object {
    const [{ dateRanges }] = AnalyticsQuestion.parse(body).requests;
    const days = daysOf(dateRanges[0]);
    const visits = VISITS.map(([source, medium, campaign, times]) => ({
        dimensionValues: [source, medium, campaign].map((value) => ({
            value,
        })),
        metricValues: [{ value: String(busyIn(days, times)) }],
    }));
    const sessions = VISITS.reduce(
        (total, visit) => total + busyIn(days, visit[3]),
        0,
    );
    return {
        reports: [
            {
                rows: [
                    {
                        metricValues: [
                            { value: String(busyIn(days, VISITS.length)) },
                            { value: String(sessions) },
                        ],
                    },
                ],
            },
            { rows: visits },
        ],
    };
}

function searchRow(days: readonly Day[], times: number, key?: string) {
    const clicks = busyIn(days, times);
    return {
        clicks,
        impressions: clicks * FEWEST,
        ...(key !== undefined && { keys: [key] }),
    };
}

function answerSearch(body: unknown): object {
    const question = SearchQuestion.parse(body);
    const days = daysUntil(question, SEARCH_DAYS_LATE);
    if (days.length === 0) {
        return {};
    }
    const [dimension = ''] = question.dimensions;
    switch (dimension) {
        case 'date': {
            return { rows: days.map((day) => searchRow([day], FEWEST, day)) };
        }
        case 'query': {
            return {
                rows: WORDS.map(([word, times]) =>
                    searchRow(days, times, word),
                ),
            };
        }
        default: {
            return { rows: [searchRow(days, FEWEST)] };
        }
    }
}

function answerProfile({ searchParams }: URL): object {
    const dateOf = (name: string): string =>
        ['year', 'month', 'day']
            .map((part) =>
                (searchParams.get(`dailyRange.${name}.${part}`) ?? '').padStart(
                    2,
                    '0',
                ),
            )
            .join('-');
    const range = Range.parse({
        endDate: dateOf('endDate'),
        startDate: dateOf('startDate'),
    });
    const datedValues = daysUntil(range, PROFILE_DAYS_LATE).map((date) => {
        const [year, month, day] = date.split('-').map(Number);
        return { date: { day, month, year }, value: String(busyOn(date)) };
    });
    return {
        multiDailyMetricTimeSeries: [
            {
                dailyMetricTimeSeries: searchParams
                    .getAll('dailyMetrics')
                    .map((dailyMetric) => ({
                        dailyMetric,
                        timeSeries: { datedValues },
                    })),
            },
        ],
    };
}

export async function answerFigures(request: Request): Promise<object | null> {
    const address = new URL(request.url);
    if (address.hostname === ANALYTICS_HOST) {
        return answerAnalytics(await request.json());
    }
    if (address.hostname === PROFILE_HOST) {
        return answerProfile(address);
    }
    return address.pathname.endsWith(SEARCH_QUESTION)
        ? answerSearch(await request.json())
        : null;
}
