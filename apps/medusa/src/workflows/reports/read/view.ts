import { dayOf, momentOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import {
    type ReportBlock,
    ReportBlockKind,
    type ReportValue,
    ReportValueKind,
    ReportView,
} from '@minomarkt/shared/shapes/report';

import type { Period } from './period.ts';

const NOON = '12:00';
const WHOLE = 100;

export const DateName = {
    PickupDay: 'Afhaaldag',
    OrderDay: 'Besteldag',
    BookedDay: 'Boekdag',
    TaxDay: 'Btw-dag',
    MollieDay: 'Dag van Mollie',
    EntryDay: 'Dag van de puntenboeking',
    ReviewDay: 'Dag van versturen of beoordelen',
    SearchDay: 'Dag van het zoeken',
    Now: 'Stand van nu',
} as const;

export type DateName = (typeof DateName)[keyof typeof DateName];

export const ORDER_CONTENTS = [
    'Met statiegeld en btw.',
    'Zonder onbetaalde en geannuleerde bestellingen.',
    'Terugbetalingen staan apart.',
].join(' ');

type Block<Kind extends ReportBlockKind> = Extract<ReportBlock, { kind: Kind }>;
export type Figure = Block<typeof ReportBlockKind.Figures>['figures'][number];
type Bar = Block<typeof ReportBlockKind.Bars>['bars'][number];
type Cell = ReportValue | null;

export interface ReportParts {
    readonly blocks: readonly ReportBlock[];
    readonly contents: string;
    readonly date: DateName;
    readonly madeAt: Date;
    readonly period: Period | null;
    readonly title: string;
}

const shortDay = new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'short',
    timeZone: SHOP_TIME_ZONE,
    year: 'numeric',
});

const weekday = new Intl.DateTimeFormat('nl-NL', {
    timeZone: SHOP_TIME_ZONE,
    weekday: 'long',
});

export function shortDayText(day: Day): string {
    return shortDay.format(momentOf(day, NOON));
}

export function monthText(day: Day): string {
    return shortDayText(day).replace(/^\d+ /, '');
}

export function weekdayText(day: Day): string {
    return weekday.format(momentOf(day, NOON));
}

export function periodText({ from, to }: Period): string {
    return from === to
        ? shortDayText(from)
        : `${shortDayText(from)} t/m ${shortDayText(to)}`;
}

export const cents = (value: number): ReportValue => ({
    kind: ReportValueKind.Cents,
    value,
});

export const count = (value: number): ReportValue => ({
    kind: ReportValueKind.Count,
    value,
});

export const percent = (value: number): ReportValue => ({
    kind: ReportValueKind.Percent,
    value,
});

export const text = (value: string): ReportValue => ({
    kind: ReportValueKind.Text,
    value,
});

export const day = (value: Day): ReportValue => ({
    kind: ReportValueKind.Day,
    value,
});

export const dayOfMoment = (moment: Date | null): Cell =>
    moment === null ? null : day(dayOf(moment));

export function changeInPercent(now: number, earlier: number): Cell {
    return earlier <= 0
        ? null
        : percent(Math.round(((now - earlier) / earlier) * WHOLE));
}

export function figure(
    label: string,
    value: Cell,
    earlier: Figure['earlier'] = [],
): Figure {
    return { label, value, earlier };
}

export function figuresBlock(
    title: string,
    figures: readonly Figure[],
): ReportBlock {
    return { kind: ReportBlockKind.Figures, title, figures: [...figures] };
}

export function tableBlock(
    title: string,
    columns: readonly string[],
    rows: readonly (readonly Cell[])[],
): ReportBlock {
    if (rows.some((row) => row.length !== columns.length)) {
        throw new Error(`A row of "${title}" does not fit its columns.`);
    }
    return {
        kind: ReportBlockKind.Table,
        title,
        columns: [...columns],
        rows: rows.map((row) => [...row]),
    };
}

export function barsBlock(title: string, bars: readonly Bar[]): ReportBlock {
    return { kind: ReportBlockKind.Bars, title, bars: [...bars] };
}

export function textBlock(title: string, content: string): ReportBlock {
    return { kind: ReportBlockKind.Text, title, text: content };
}

export function buildReport({
    blocks,
    contents,
    date,
    madeAt,
    period,
    title,
}: ReportParts): ReportView {
    if (contents.trim() === '') {
        throw new Error(`The report "${title}" does not say what is in it.`);
    }
    return ReportView.parse({
        title,
        dateName: period === null ? date : `${date}: ${periodText(period)}`,
        contents,
        madeAt: madeAt.toISOString(),
        blocks,
    });
}
