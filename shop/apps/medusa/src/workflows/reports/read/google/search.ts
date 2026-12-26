import { searchconsole } from '@googleapis/searchconsole';
import { addDays } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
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

const ACTION = 'read_search';
const DAYS_BACK = 10;
const MOST_WORDS = 3;

const Dimension = { Date: 'date', Query: 'query' } as const;

type Dimension = (typeof Dimension)[keyof typeof Dimension];

const counts = {
    clicks: z.number().nonnegative(),
    impressions: z.number().nonnegative(),
};

const answerOf = <Row extends z.ZodType>(row: Row) =>
    z
        .object({ rows: z.array(row).default([]) })
        .transform(({ rows }) => rows);

const Totals = answerOf(z.object(counts));
const Days = answerOf(z.object({ ...counts, keys: z.tuple([Day]) }));
const Words = answerOf(z.object({ ...counts, keys: z.tuple([z.string()]) }));

async function askSearch<Shape extends z.ZodType>(
    { from, to }: Period,
    shape: Shape,
    question: { readonly dimension?: Dimension; readonly most?: number } = {},
): Promise<z.output<Shape>> {
    const { searchConsoleSite } = await readSettings(SettingGroup.Google);
    if (searchConsoleSite === '') {
        return throwSourceFault(SourceFault.NotSetUp);
    }
    const auth = await googleClient(GooglePermission.SearchConsole);
    let answer: unknown;
    try {
        ({ data: answer } = await searchconsole({
            auth,
            version: 'v1',
        }).searchanalytics.query(
            {
                requestBody: {
                    dimensions: question.dimension
                        ? [question.dimension]
                        : [],
                    endDate: to,
                    rowLimit: question.most,
                    startDate: from,
                },
                siteUrl: searchConsoleSite,
            },
            { timeout: LONGEST_ANSWER_MS },
        ));
    } catch (error) {
        throw asGoogleFault(ACTION, error);
    }
    const rows = shape.safeParse(answer);
    return rows.success
        ? rows.data
        : throwGoogleFault(ACTION, GoogleFault.WrongAnswer);
}

export const searchSource: GoogleSource = {
    name: 'search',
    title: 'Google zoeken (Search Console)',
    readLastDay: async (today) => {
        const days = await askSearch(
            { from: addDays(today, -DAYS_BACK), to: addDays(today, -1) },
            Days,
            { dimension: Dimension.Date },
        );
        return (
            days
                .map(({ keys: [day] }) => day)
                .toSorted()
                .at(-1) ?? throwSourceFault(SourceFault.NoFigures)
        );
    },
    readFigures: async (period) => {
        const [[total], words] = await Promise.all([
            askSearch(period, Totals),
            askSearch(period, Words, {
                dimension: Dimension.Query,
                most: MOST_WORDS,
            }),
        ]);
        return {
            figures: [
                { label: 'Klikken', value: total?.clicks ?? 0 },
                { label: 'Vertoningen', value: total?.impressions ?? 0 },
            ],
            words: words.map(({ clicks, keys: [word] }) => ({
                clicks,
                word,
            })),
        };
    },
};
