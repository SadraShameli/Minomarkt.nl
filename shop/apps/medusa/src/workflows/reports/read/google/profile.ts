import { addDays } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { GooglePermission } from '@minomarkt/shared/settings/google';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

import { askGoogle, googleClient } from '../../../../lib/google/client.ts';
import { readSettings } from '../../../../modules/system/settings/read.ts';
import { daysOf, type Period } from '../period.ts';
import {
    type GoogleSource,
    LONGEST_ANSWER_MS,
    SourceFault,
    throwSourceFault,
} from './source.ts';

const ACTION = 'read_profile';
const PROFILE_ADDRESS = 'https://businessprofileperformance.googleapis.com/v1';
const DAYS_BACK = 14;

const DailyMetric = {
    MapsOnPhone: 'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
    SearchOnPhone: 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
    MapsOnComputer: 'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
    SearchOnComputer: 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
    Directions: 'BUSINESS_DIRECTION_REQUESTS',
    Calls: 'CALL_CLICKS',
    Website: 'WEBSITE_CLICKS',
} as const;

type DailyMetric = (typeof DailyMetric)[keyof typeof DailyMetric];

const FIGURES: readonly {
    readonly label: string;
    readonly metrics: readonly DailyMetric[];
}[] = [
    {
        label: 'Weergaven',
        metrics: [
            DailyMetric.MapsOnPhone,
            DailyMetric.SearchOnPhone,
            DailyMetric.MapsOnComputer,
            DailyMetric.SearchOnComputer,
        ],
    },
    { label: 'Routeverzoeken', metrics: [DailyMetric.Directions] },
    { label: 'Klikken op bellen', metrics: [DailyMetric.Calls] },
    { label: 'Websiteklikken', metrics: [DailyMetric.Website] },
];

const GoogleDate = z
    .object({ day: z.int(), month: z.int(), year: z.int() })
    .transform(({ day, month, year }): Day =>
        [
            String(year).padStart(4, '0'),
            String(month).padStart(2, '0'),
            String(day).padStart(2, '0'),
        ].join('-'),
    );

const Series = z.object({
    multiDailyMetricTimeSeries: z
        .array(
            z.object({
                dailyMetricTimeSeries: z
                    .array(
                        z.object({
                            dailyMetric: z.enum(DailyMetric),
                            timeSeries: z
                                .object({
                                    datedValues: z
                                        .array(
                                            z.object({
                                                date: GoogleDate,
                                                value: z
                                                    .string()
                                                    .regex(/^\d+$/)
                                                    .optional(),
                                            }),
                                        )
                                        .default([]),
                                })
                                .default({ datedValues: [] }),
                        }),
                    )
                    .default([]),
            }),
        )
        .default([]),
});

interface DatedValue {
    readonly day: Day;
    readonly metric: DailyMetric;
    readonly value: number;
}

function addressOf(locationId: string, { from, to }: Period): string {
    const address = new URL(
        `${PROFILE_ADDRESS}/locations/${locationId}:fetchMultiDailyMetricsTimeSeries`,
    );
    for (const metric of Object.values(DailyMetric)) {
        address.searchParams.append('dailyMetrics', metric);
    }
    for (const [name, date] of [
        ['startDate', from],
        ['endDate', to],
    ] as const) {
        const [year = 0, month = 0, day = 0] = date.split('-').map(Number);
        for (const [part, value] of Object.entries({ day, month, year })) {
            address.searchParams.set(
                `dailyRange.${name}.${part}`,
                String(value),
            );
        }
    }
    return address.href;
}

async function readValues(period: Period): Promise<DatedValue[]> {
    const { locationId } = await readSettings(SettingGroup.Google);
    if (locationId === '') {
        return throwSourceFault(SourceFault.NotSetUp);
    }
    const client = await googleClient(GooglePermission.BusinessProfile);
    const { multiDailyMetricTimeSeries: groups } = await askGoogle(client, {
        action: ACTION,
        shape: Series,
        timeout: LONGEST_ANSWER_MS,
        url: addressOf(locationId, period),
    });
    return groups
        .flatMap(({ dailyMetricTimeSeries }) => dailyMetricTimeSeries)
        .flatMap(({ dailyMetric: metric, timeSeries: { datedValues } }) =>
            datedValues.flatMap(({ date: day, value }) =>
                value === undefined
                    ? []
                    : [{ day, metric, value: Number(value) }],
            ),
        );
}

export const profileSource: GoogleSource = {
    name: 'profile',
    title: 'Google-bedrijfsprofiel',
    readLastDay: async (today) => {
        const values = await readValues({
            from: addDays(today, -DAYS_BACK),
            to: addDays(today, -1),
        });
        return (
            values
                .map(({ day }) => day)
                .toSorted()
                .at(-1) ?? throwSourceFault(SourceFault.NoFigures)
        );
    },
    readFigures: async (period) => {
        const values = await readValues(period);
        const known = new Set(values.map(({ day }) => day));
        if (daysOf(period).some((day) => !known.has(day))) {
            return throwSourceFault(SourceFault.Incomplete);
        }
        return {
            figures: FIGURES.map(({ label, metrics }) => ({
                label,
                value: values
                    .filter(({ metric }) => metrics.includes(metric))
                    .reduce((sum, { value }) => sum + value, 0),
            })),
            words: [],
        };
    },
};
