import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { worthOfPoints } from '@minomarkt/money';
import { captureError } from '@minomarkt/observability/logger';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    PointsExpiry,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { POINTS_MODULE } from '~/modules/points/index';
import {
    balanceOf,
    type NextExpiry,
    nextExpiryOf,
} from '~/modules/points/lots';
import type { PointsEntry } from '~/modules/points/models/points-entry';
import type { PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

import { momentsOf, type Period } from './period.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    dayOfMoment,
    figure,
    figuresBlock,
    tableBlock,
    text,
    textBlock,
} from './view.ts';

export const EXPIRY_DAYS = 30;
const LONGEST_DAYS = 365;
const START_DAYS = 30;
const TOP_CUSTOMERS = 5;
const EXPIRY_TITLE = `Vervalt binnen ${EXPIRY_DAYS} dagen`;

export const KIND_NAMES = {
    [PointsKind.Earned]: 'Gespaard',
    [PointsKind.Redeemed]: 'Ingewisseld',
    [PointsKind.Reversed]: 'Teruggedraaid',
    [PointsKind.Restored]: 'Teruggeboekt',
    [PointsKind.Expired]: 'Vervallen',
    [PointsKind.Manual]: 'Correctie',
} as const satisfies Readonly<Record<PointsKind, string>>;

const CUSTOMER_COLUMNS = ['Klant', 'Punten'];

export const PointsQuestion = z.object({
    days: z.coerce.number().int().min(1).max(LONGEST_DAYS).default(START_DAYS),
});
export type PointsQuestion = z.infer<typeof PointsQuestion>;

type Entry = InferTypeOf<typeof PointsEntry>;
type Names = ReadonlyMap<string, string>;

export interface CustomerPoints {
    readonly customerId: string;
    readonly points: number;
}

export interface CustomerExpiry extends NextExpiry {
    readonly customerId: string;
}

interface Expiries {
    readonly coming: readonly CustomerExpiry[];
    readonly unknown: number;
}

interface KindTotal {
    readonly bookings: number;
    readonly kind: PointsKind;
    readonly points: number;
}

interface OpenPoints {
    readonly customers: number;
    readonly customersBelow: number;
    readonly points: number;
    readonly pointsBelow: number;
    readonly worthCents: Cents;
}

export interface PointsFacts {
    readonly below: readonly CustomerPoints[];
    readonly expiries: Expiries;
    readonly kinds: readonly KindTotal[];
    readonly names: Names;
    readonly open: OpenPoints;
    readonly period: Period;
    readonly settings: PointsSettings;
    readonly top: readonly CustomerPoints[];
}

const Customers = z.array(
    z.object({
        id: z.string(),
        first_name: z.string().nullish(),
        last_name: z.string().nullish(),
    }),
);

async function readNames(
    scope: MedusaContainer,
    customerIds: readonly string[],
): Promise<Names> {
    if (customerIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'customer',
            fields: ['id', 'first_name', 'last_name'],
            filters: { id: [...new Set(customerIds)] },
        });
    return new Map(
        Customers.parse(data).map(({ first_name, id, last_name }) => [
            id,
            [first_name, last_name].filter(Boolean).join(' ') ||
                'Klant zonder naam',
        ]),
    );
}

export function nameOf(names: Names, customerId: string): string {
    return names.get(customerId) ?? 'Verwijderde klant';
}

function balancesOf(entries: readonly Entry[]): CustomerPoints[] {
    const final = entries.filter(({ state }) => state === PointsState.Final);
    return [...Map.groupBy(final, ({ customer_id }) => customer_id)]
        .map(([customerId, own]) => ({ customerId, points: balanceOf(own) }))
        .toSorted((one, other) => other.points - one.points);
}

function expiriesOf(
    entries: readonly Entry[],
    settings: PointsSettings,
    until: Date,
): Expiries {
    const coming: CustomerExpiry[] = [];
    let unknown = 0;
    for (const [customerId, own] of Map.groupBy(
        entries,
        ({ customer_id }) => customer_id,
    )) {
        try {
            const next = nextExpiryOf(own, settings);
            if (next !== null && next.at < until) {
                coming.push({ ...next, customerId });
            }
        } catch (error) {
            unknown += 1;
            captureError(
                new Error('The next expiry of points is unknown', {
                    cause: error,
                }),
            );
        }
    }
    return {
        coming: coming.toSorted(
            (one, other) => one.at.getTime() - other.at.getTime(),
        ),
        unknown,
    };
}

function totalsPerKind(entries: readonly Entry[], period: Period): KindTotal[] {
    const { from, until } = momentsOf(period);
    const booked = entries.filter(
        ({ created_at, state }) =>
            state === PointsState.Final &&
            created_at >= from &&
            created_at < until,
    );
    return Object.values(PointsKind).flatMap((kind) => {
        const own = booked.filter((entry) => entry.kind === kind);
        return own.length === 0
            ? []
            : [{ bookings: own.length, kind, points: balanceOf(own) }];
    });
}

export function pointsNeverExpire({
    enabled,
    expiry,
}: Pick<PointsSettings, 'enabled' | 'expiry'>): boolean {
    return !enabled || expiry === PointsExpiry.Never;
}

function kindsBlock(kinds: readonly KindTotal[]): ReportBlock {
    if (kinds.length === 0) {
        return textBlock(
            'Per soort',
            'Er zijn in deze periode geen punten bijgeboekt of afgeschreven.',
        );
    }
    return tableBlock(
        'Per soort',
        ['Soort', 'Punten', 'Boekingen'],
        kinds.map(({ bookings, kind, points }) => [
            text(KIND_NAMES[kind]),
            count(points),
            count(bookings),
        ]),
    );
}

function openPoints(
    balances: readonly CustomerPoints[],
    { pointValueHundredths }: PointsSettings,
): OpenPoints {
    const above = balances.filter(({ points }) => points > 0);
    const below = balances.filter(({ points }) => points < 0);
    const points = balanceOf(above);
    return {
        customers: above.length,
        customersBelow: below.length,
        points,
        pointsBelow: balanceOf(below),
        worthCents: worthOfPoints(points, pointValueHundredths),
    };
}

function openBlocks(open: OpenPoints, settings: PointsSettings): ReportBlock[] {
    return [
        figuresBlock('Punten op klantaccounts', [
            figure('Openstaande punten', count(open.points)),
            figure('Waarde van die punten nu', cents(open.worthCents)),
            figure('Klanten met punten', count(open.customers)),
            figure('Klanten onder nul', count(open.customersBelow)),
            figure('Punten onder nul', count(open.pointsBelow)),
        ]),
        ...(settings.enabled
            ? []
            : [textBlock('Mino Punten', 'Sparen staat uit.')]),
    ];
}

function customersBlock(
    title: string,
    customers: readonly CustomerPoints[],
    names: Names,
): ReportBlock[] {
    return customers.length === 0
        ? []
        : [
              tableBlock(
                  title,
                  CUSTOMER_COLUMNS,
                  customers.map(({ customerId, points }) => [
                      text(nameOf(names, customerId)),
                      count(points),
                  ]),
              ),
          ];
}

function expiryBlocks(
    { coming, unknown }: Expiries,
    settings: PointsSettings,
    names: Names,
): ReportBlock[] {
    const nothing = pointsNeverExpire(settings)
        ? 'Mino Punten vervallen nu niet.'
        : `Er vervallen geen punten binnen ${EXPIRY_DAYS} dagen.`;
    return [
        coming.length === 0
            ? textBlock(EXPIRY_TITLE, nothing)
            : tableBlock(
                  EXPIRY_TITLE,
                  [...CUSTOMER_COLUMNS, 'Vervalt op'],
                  coming.map(({ at, customerId, points }) => [
                      text(nameOf(names, customerId)),
                      count(points),
                      dayOfMoment(at),
                  ]),
              ),
        ...(unknown === 0
            ? []
            : [
                  figuresBlock('Verval onbekend', [
                      figure('Klanten om te controleren', count(unknown)),
                  ]),
              ]),
    ];
}

export async function readPointsFacts(
    scope: MedusaContainer,
    { days }: PointsQuestion,
    now: Date = new Date(),
): Promise<PointsFacts> {
    const today = dayOf(now);
    const period = { from: addDays(today, 1 - days), to: today };
    const [settings, entries] = await Promise.all([
        readSettings(SettingGroup.Points),
        scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries(
                { state: [PointsState.Final, PointsState.Held] },
                { order: { created_at: 'ASC', id: 'ASC' } },
            ),
    ]);
    const balances = balancesOf(entries);
    const top = balances
        .filter(({ points }) => points > 0)
        .slice(0, TOP_CUSTOMERS);
    const below = balances.filter(({ points }) => points < 0).toReversed();
    const { until } = momentsOf({
        from: today,
        to: addDays(today, EXPIRY_DAYS),
    });
    const expiries = expiriesOf(entries, settings, until);
    const names = await readNames(
        scope,
        [...top, ...below, ...expiries.coming].map(
            ({ customerId }) => customerId,
        ),
    );
    return {
        below,
        expiries,
        kinds: totalsPerKind(entries, period),
        names,
        open: openPoints(balances, settings),
        period,
        settings,
        top,
    };
}

export async function readPointsFigures(
    scope: MedusaContainer,
    question: PointsQuestion,
    now: Date = new Date(),
): Promise<ReportView> {
    const { below, expiries, kinds, names, open, period, settings, top } =
        await readPointsFacts(scope, question, now);
    return buildReport({
        blocks: [
            kindsBlock(kinds),
            ...openBlocks(open, settings),
            ...customersBlock('Klanten met de meeste punten', top, names),
            ...customersBlock('Klanten onder nul', below, names),
            ...expiryBlocks(expiries, settings, names),
        ],
        contents:
            'Alleen punten die vaststaan. Zonder punten die nog wachten of gereserveerd zijn. Saldi en verval zijn van nu.',
        date: DateName.EntryDay,
        madeAt: now,
        period,
        title: 'Mino Punten',
    });
}
