import type { MedusaContainer } from '@medusajs/framework/types';
import { addMinutes, SHOP_TIME_ZONE, timeOf } from '@minomarkt/shared/dates';
import type { ReportBlock } from '@minomarkt/shared/shapes/report';

import {
    lengthOf,
    movePeriod,
    type Period,
    periodBefore,
    PeriodChoice,
    sameTimeOn,
    yearBefore,
} from './period.ts';
import { readFigures, type Sold } from './staff-figures.ts';
import {
    cents,
    changeInPercent,
    count,
    shortDayText,
    tableBlock,
    text,
} from './view.ts';

const DAYS_IN_WEEK = 7;
const COLUMNS = [
    'Vergeleken met',
    'Bestellingen toen',
    'Verschil in bestellingen',
    'Bestelwaarde toen',
    'Verschil in bestelwaarde',
];

export interface EarlierPeriod {
    readonly label: string;
    readonly period: Period;
    readonly placedBefore: Date | null;
}

export interface EarlierSold {
    readonly label: string;
    readonly sold: Sold;
}

const weekday = new Intl.DateTimeFormat('nl-NL', {
    timeZone: SHOP_TIME_ZONE,
    weekday: 'long',
});

function weekdayOf({ from }: Period): string {
    return weekday.format(new Date(from));
}

export function lastYearOf(period: Period): EarlierPeriod {
    const earlier = yearBefore(period);
    return {
        label:
            lengthOf(period) === 1
                ? `Vorig jaar, ${weekdayOf(earlier)} ${shortDayText(earlier.from)}`
                : 'Dezelfde periode vorig jaar',
        period: earlier,
        placedBefore: null,
    };
}

export function wholeDaysBefore(today: Period): EarlierPeriod[] {
    const lastWeek = movePeriod(today, -DAYS_IN_WEEK);
    return [
        {
            label: 'Gisteren',
            period: movePeriod(today, -1),
            placedBefore: null,
        },
        {
            label: `Vorige ${weekdayOf(lastWeek)}`,
            period: lastWeek,
            placedBefore: null,
        },
    ];
}

export function atSameTime(
    earlier: readonly EarlierPeriod[],
    now: Date,
): EarlierPeriod[] {
    return earlier.map((asked) => ({
        ...asked,
        placedBefore: addMinutes(sameTimeOn(asked.period.from, now), 1),
    }));
}

export function earlierPeriods(
    choice: PeriodChoice,
    period: Period | null,
    now: Date,
): EarlierPeriod[] {
    if (period === null) {
        return [];
    }
    if (choice === PeriodChoice.Today) {
        return atSameTime(
            [...wholeDaysBefore(period), lastYearOf(period)],
            now,
        );
    }
    const days = lengthOf(period);
    return [
        {
            label: days === 1 ? 'De dag ervoor' : `De ${days} dagen ervoor`,
            period: periodBefore(period),
            placedBefore: null,
        },
        lastYearOf(period),
    ];
}

export function comparisonBlock(
    title: string,
    now: Sold,
    earlier: readonly EarlierSold[],
): ReportBlock {
    return tableBlock(
        title,
        COLUMNS,
        earlier.map(({ label, sold }) => [
            text(label),
            count(sold.orders),
            count(now.orders - sold.orders),
            cents(sold.valueCents),
            changeInPercent(now.valueCents, sold.valueCents),
        ]),
    );
}

export function sameTimeTitle(now: Date): string {
    return `Geboekt tegen ${timeOf(now)}, vergeleken met hetzelfde tijdstip`;
}

export async function readComparison(
    scope: MedusaContainer,
    title: string,
    current: Sold,
    earlier: readonly EarlierPeriod[],
    now: Date,
): Promise<ReportBlock[]> {
    const sold: EarlierSold[] = [];
    for (const { label, period, placedBefore } of earlier) {
        const figures = await readFigures(scope, period, now, placedBefore);
        sold.push({ label, sold: figures });
    }
    return sold.length === 0 ? [] : [comparisonBlock(title, current, sold)];
}
