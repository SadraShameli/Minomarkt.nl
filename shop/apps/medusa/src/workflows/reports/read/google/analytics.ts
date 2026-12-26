import { BetaAnalyticsDataClient } from '@google-analytics/data';
import { addDays } from '@minomarkt/shared/dates';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { googleClient } from '../../../../lib/google/client.ts';
import {
    asGoogleFault,
    GoogleFault,
    throwGoogleFault,
} from '../../../../lib/google/errors.ts';
import { readSettings } from '../../../../modules/system/settings/read.ts';
import type { Period } from '../period.ts';
import {
    type GoogleSource,
    LONGEST_ANSWER_MS,
    SourceFault,
    throwSourceFault,
} from './source.ts';

const ACTION = 'read_visitors';
const MOST_ROWS = 1000;
const PROFILE_CAMPAIGN = 'gbp_';
const DELIVERY_SOURCE = 'thuisbezorgd';

const Channel = {
    Search: 'search',
    Profile: 'profile',
    Delivery: 'delivery',
    Direct: 'direct',
    Other: 'other',
} as const;

type Channel = (typeof Channel)[keyof typeof Channel];

const CHANNEL_NAMES: Readonly<Record<Channel, string>> = {
    [Channel.Search]: 'via Google zoeken',
    [Channel.Profile]: 'via Google-bedrijfsprofiel',
    [Channel.Delivery]: 'via Thuisbezorgd',
    [Channel.Direct]: 'direct',
    [Channel.Other]: 'overig',
};

const Count = z
    .object({ value: z.string().regex(/^\d+$/) })
    .transform(({ value }) => Number(value));

const Name = z.object({ value: z.string() }).transform(({ value }) => value);

const rowsOf = <Row extends z.ZodType>(row: Row) =>
    z.object({
        rows: z
            .array(row)
            .nullish()
            .transform((rows) => rows ?? []),
    });

const Reports = z.object({
    reports: z.tuple([
        rowsOf(z.object({ metricValues: z.tuple([Count, Count]) })),
        rowsOf(
            z.object({
                dimensionValues: z.tuple([Name, Name, Name]),
                metricValues: z.tuple([Count]),
            }),
        ),
    ]),
});

type Reports = z.infer<typeof Reports>;

export function channelOf(
    source: string,
    medium: string,
    campaign: string,
): Channel {
    const from = source.toLowerCase();
    if (campaign.toLowerCase().startsWith(PROFILE_CAMPAIGN)) {
        return Channel.Profile;
    }
    if (from.includes(DELIVERY_SOURCE)) {
        return Channel.Delivery;
    }
    if (from === 'google' && medium.toLowerCase() === 'organic') {
        return Channel.Search;
    }
    return from === '(direct)' ? Channel.Direct : Channel.Other;
}

async function readProperty(): Promise<string> {
    const { analyticsPropertyId } = await readSettings(SettingGroup.Google);
    return analyticsPropertyId === ''
        ? throwSourceFault(SourceFault.NotSetUp)
        : analyticsPropertyId;
}

async function askReports({ from, to }: Period): Promise<Reports> {
    const property = await readProperty();
    const authClient = await googleClient(GooglePermission.Analytics);
    const dateRanges = [{ endDate: to, startDate: from }];
    const analytics = new BetaAnalyticsDataClient({
        authClient,
        fallback: true,
    });
    let answer: unknown;
    try {
        [answer] = await analytics.batchRunReports(
            {
                property: `properties/${property}`,
                requests: [
                    {
                        dateRanges,
                        metrics: [
                            { name: 'activeUsers' },
                            { name: 'sessions' },
                        ],
                    },
                    {
                        dateRanges,
                        dimensions: [
                            { name: 'sessionSource' },
                            { name: 'sessionMedium' },
                            { name: 'sessionCampaignName' },
                        ],
                        limit: MOST_ROWS,
                        metrics: [{ name: 'sessions' }],
                    },
                ],
            },
            { timeout: LONGEST_ANSWER_MS },
        );
    } catch (error) {
        throw asGoogleFault(ACTION, error);
    }
    const reports = Reports.safeParse(answer);
    return reports.success
        ? reports.data
        : throwGoogleFault(ACTION, GoogleFault.WrongAnswer);
}

export const analyticsSource: GoogleSource = {
    name: 'analytics',
    title: 'Websitebezoek (Google Analytics)',
    readLastDay: async (today) => {
        await readProperty();
        return addDays(today, -1);
    },
    readFigures: async (period) => {
        const {
            reports: [totals, visits],
        } = await askReports(period);
        const [visitors, sessions] = totals.rows[0]?.metricValues ?? [0, 0];
        const channels = Object.values(Channel).map((channel) => ({
            label: CHANNEL_NAMES[channel],
            value: visits.rows
                .filter(
                    ({ dimensionValues }) =>
                        channelOf(...dimensionValues) === channel,
                )
                .reduce((sum, { metricValues: [count] }) => sum + count, 0),
        }));
        return {
            figures: [
                { label: 'Bezoekers', value: visitors },
                { label: 'Bezoeken', value: sessions },
                ...channels,
            ],
            words: [],
        };
    },
};
