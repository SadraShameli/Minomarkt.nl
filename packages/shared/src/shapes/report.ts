import * as z from 'zod';

import { Day, Moment } from './basics.ts';

export const ReportValueKind = {
    Cents: 'cents',
    Count: 'count',
    Percent: 'percent',
    Text: 'text',
    Day: 'day',
} as const;
export type ReportValueKind =
    (typeof ReportValueKind)[keyof typeof ReportValueKind];

export const ReportBlockKind = {
    Figures: 'figures',
    Table: 'table',
    Bars: 'bars',
    Text: 'text',
} as const;
export type ReportBlockKind =
    (typeof ReportBlockKind)[keyof typeof ReportBlockKind];

export const ReportValue = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal(ReportValueKind.Cents), value: z.int() }),
    z.object({ kind: z.literal(ReportValueKind.Count), value: z.number() }),
    z.object({ kind: z.literal(ReportValueKind.Percent), value: z.number() }),
    z.object({ kind: z.literal(ReportValueKind.Text), value: z.string() }),
    z.object({ kind: z.literal(ReportValueKind.Day), value: Day }),
]);
export type ReportValue = z.infer<typeof ReportValue>;

const heading = { title: z.string() };

export const ReportBlock = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal(ReportBlockKind.Figures),
        ...heading,
        figures: z.array(
            z.object({
                label: z.string(),
                value: ReportValue.nullable(),
                earlier: z.array(
                    z.object({
                        label: z.string(),
                        value: ReportValue.nullable(),
                    }),
                ),
            }),
        ),
    }),
    z.object({
        kind: z.literal(ReportBlockKind.Table),
        ...heading,
        columns: z.array(z.string()),
        rows: z.array(z.array(ReportValue.nullable())),
    }),
    z.object({
        kind: z.literal(ReportBlockKind.Bars),
        ...heading,
        bars: z.array(z.object({ label: z.string(), value: ReportValue })),
    }),
    z.object({
        kind: z.literal(ReportBlockKind.Text),
        ...heading,
        text: z.string(),
    }),
]);
export type ReportBlock = z.infer<typeof ReportBlock>;

export const ReportView = z.object({
    title: z.string(),
    dateName: z.string(),
    contents: z.string(),
    madeAt: Moment,
    blocks: z.array(ReportBlock),
});
export type ReportView = z.infer<typeof ReportView>;
