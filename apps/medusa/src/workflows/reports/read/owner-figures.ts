import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import { dayOf, SHOP_TIME_ZONE } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import * as z from 'zod';

import { readGoogleFault } from '~/lib/google/errors';

import { analyticsSource } from './google/analytics.ts';
import { profileSource } from './google/profile.ts';
import { searchSource } from './google/search.ts';
import {
    type GoogleSource,
    readSourceFault,
    SourceFault,
    SourceFigures,
    throwSourceFault,
    unavailableBlock,
} from './google/source.ts';
import {
    ClosedKind,
    closedPeriod,
    earlierClosed,
    type Period,
} from './period.ts';
import { readFigures } from './staff-figures.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    figure,
    figuresBlock,
    ORDER_CONTENTS,
    shortDayText,
    tableBlock,
    text,
} from './view.ts';

const PLACE = 'owner-figures';
const KEPT_FOR_SECONDS = 24 * 60 * 60;
const ORDERS_TITLE = 'Websitebestellingen op afhaaldag';
const GOOGLE_CONTENTS =
    'De cijfers van Google tellen op de dag van het bezoek. Heeft Google die dag nog niet, dan zie je de laatste volledige dag.';

const SOURCES: readonly GoogleSource[] = [
    analyticsSource,
    searchSource,
    profileSource,
];

const TITLES: Readonly<Record<ClosedKind, string>> = {
    [ClosedKind.Day]: 'Cijfers van de laatste volledige dag',
    [ClosedKind.Week]: 'Weekcijfers',
    [ClosedKind.Month]: 'Maandcijfers',
};

const EARLIER_LABELS: Readonly<Record<ClosedKind, readonly string[]>> = {
    [ClosedKind.Day]: [
        'Dag ervoor',
        'Zelfde dag vorige week',
        'Zelfde dag vorig jaar',
    ],
    [ClosedKind.Week]: ['Week ervoor', 'Zelfde week vorig jaar'],
    [ClosedKind.Month]: ['Maand ervoor', 'Zelfde maand vorig jaar'],
};

const KeptFigures = z.object({
    current: SourceFigures,
    earlier: z.array(SourceFigures.nullable()),
    period: z.object({ from: Day, to: Day }),
});

type KeptFigures = z.infer<typeof KeptFigures>;

export interface OwnerFigures {
    readonly failed: readonly string[];
    readonly view: ReportView;
}

interface SourceBlocks {
    readonly blocks: readonly ReportBlock[];
    readonly failed: string | null;
}

const weekday = new Intl.DateTimeFormat('nl-NL', {
    timeZone: SHOP_TIME_ZONE,
    weekday: 'long',
});

function titleOn(title: string, kind: ClosedKind, { to }: Period): string {
    return kind === ClosedKind.Day
        ? `${title} · ${weekday.format(new Date(to))} ${shortDayText(to)}`
        : title;
}

function earlierOf<Figures>(
    kind: ClosedKind,
    earlier: readonly Figures[],
    valueOf: (figures: Figures) => ReturnType<typeof count> | null,
) {
    return earlier.map((figures, place) => ({
        label: EARLIER_LABELS[kind][place] ?? '',
        value: valueOf(figures),
    }));
}

async function readOrdersBlock(
    scope: MedusaContainer,
    kind: ClosedKind,
    now: Date,
): Promise<ReportBlock> {
    const period = closedPeriod(kind, dayOf(now));
    const [current, earlier] = await Promise.all([
        readFigures(scope, period, now),
        Promise.all(
            earlierClosed(kind, period).map((before) =>
                readFigures(scope, before, now),
            ),
        ),
    ]);
    return figuresBlock(titleOn(ORDERS_TITLE, kind, period), [
        figure(
            'Bestellingen',
            count(current.orders),
            earlierOf(kind, earlier, ({ orders }) => count(orders)),
        ),
        figure(
            'Bestelwaarde',
            cents(current.valueCents),
            earlierOf(kind, earlier, ({ valueCents }) => cents(valueCents)),
        ),
    ]);
}

async function readCompletePeriod(
    source: GoogleSource,
    kind: ClosedKind,
    today: Day,
): Promise<Period> {
    const lastDay = await source.readLastDay(today);
    if (kind === ClosedKind.Day) {
        return { from: lastDay, to: lastDay };
    }
    const period = closedPeriod(kind, today);
    return period.to <= lastDay
        ? period
        : throwSourceFault(SourceFault.Incomplete);
}

async function readEarlier(
    source: GoogleSource,
    period: Period,
): Promise<SourceFigures | null> {
    try {
        return await source.readFigures(period);
    } catch (error) {
        if (readSourceFault(error) === SourceFault.Incomplete) {
            return null;
        }
        throw error;
    }
}

async function askSource(
    source: GoogleSource,
    kind: ClosedKind,
    today: Day,
): Promise<KeptFigures> {
    const period = await readCompletePeriod(source, kind, today);
    const current = await source.readFigures(period);
    const earlier = await Promise.all(
        earlierClosed(kind, period).map((before) =>
            readEarlier(source, before),
        ),
    );
    return { current, earlier, period };
}

async function readKeptFigures(
    scope: MedusaContainer,
    source: GoogleSource,
    kind: ClosedKind,
    today: Day,
): Promise<KeptFigures> {
    const caching = scope.resolve(Modules.CACHING);
    const key = [PLACE, source.name, kind, today].join(':');
    const kept = KeptFigures.safeParse(await caching.get({ key }));
    if (kept.success) {
        return kept.data;
    }
    const data = await askSource(source, kind, today);
    await caching.set({ data, key, tags: [], ttl: KEPT_FOR_SECONDS });
    return data;
}

function sourceBlocks(
    title: string,
    kind: ClosedKind,
    { current, earlier, period }: KeptFigures,
): ReportBlock[] {
    const block = figuresBlock(
        titleOn(title, kind, period),
        current.figures.map(({ label, value }) =>
            figure(
                label,
                count(value),
                earlierOf(kind, earlier, (figures) => {
                    const before = figures?.figures.find(
                        (one) => one.label === label,
                    );
                    return before ? count(before.value) : null;
                }),
            ),
        ),
    );
    return current.words.length === 0
        ? [block]
        : [
              block,
              tableBlock(
                  'Meest geklikte zoekopdrachten',
                  ['Zoekopdracht', 'Klikken'],
                  current.words.map(({ clicks, word }) => [
                      text(word),
                      count(clicks),
                  ]),
              ),
          ];
}

async function readSource(
    scope: MedusaContainer,
    source: GoogleSource,
    kind: ClosedKind,
    today: Day,
): Promise<SourceBlocks> {
    try {
        const figures = await readKeptFigures(scope, source, kind, today);
        return {
            blocks: sourceBlocks(source.title, kind, figures),
            failed: null,
        };
    } catch (error) {
        if (
            readSourceFault(error) === null &&
            readGoogleFault(error) === null
        ) {
            captureError(error, {
                fields: { source: source.name },
                tag: 'reports',
            });
        }
        return {
            blocks: [unavailableBlock(source, error)],
            failed: source.name,
        };
    }
}

export async function readOwnerFiguresWithFaults(
    scope: MedusaContainer,
    kind: ClosedKind,
    now: Date = new Date(),
): Promise<OwnerFigures> {
    const today = dayOf(now);
    const [orders, sources] = await Promise.all([
        readOrdersBlock(scope, kind, now),
        Promise.all(
            SOURCES.map((source) => readSource(scope, source, kind, today)),
        ),
    ]);
    return {
        failed: sources.flatMap(({ failed }) => failed ?? []),
        view: buildReport({
            blocks: [orders, ...sources.flatMap(({ blocks }) => blocks)],
            contents: `${ORDER_CONTENTS} ${GOOGLE_CONTENTS}`,
            date: DateName.PickupDay,
            madeAt: now,
            period: closedPeriod(kind, today),
            title: TITLES[kind],
        }),
    };
}

export async function readOwnerFigures(
    scope: MedusaContainer,
    kind: ClosedKind,
    now?: Date,
): Promise<ReportView> {
    return (await readOwnerFiguresWithFaults(scope, kind, now)).view;
}
