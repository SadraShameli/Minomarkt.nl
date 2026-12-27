import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import { dayOf } from '@minomarkt/shared/dates';
import type { PointsSettings } from '@minomarkt/shared/settings/points';
import type { Day } from '@minomarkt/shared/shapes/basics';
import {
    PointsExpiry,
    PointsFilter,
    PointsState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { addDays, subDays } from 'date-fns';
import { z } from 'zod';

import { mapInGroups } from '~/lib/do-each';
import { POINTS_MODULE } from '~/modules/points/index';
import type { NextExpiry } from '~/modules/points/lots';
import type { PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

const BALANCES_PER_PAGE = 20;
const CUSTOMERS_AT_ONCE = 10;

const DAYS_AHEAD = 30;

export const PointsListQuestion = z.object({
    filter: z.enum(PointsFilter).default(PointsFilter.All),
    page: z.coerce.number().int().positive().default(1),
});

export type PointsListQuestion = z.infer<typeof PointsListQuestion>;

export interface BalanceForStaff {
    readonly balance: number;
    readonly customerId: string;
    readonly email: string;
    readonly expiryIsUnknown: boolean;
    readonly held: number;
    readonly name: string;
    readonly nextExpiry: {
        readonly day: Day;
        readonly points: number;
    } | null;
    readonly pending: number;
}

export interface FoundBalances {
    readonly customers: readonly BalanceForStaff[];
    readonly sum: number;
    readonly total: number;
}

const TOTALS = `
    with "totals" as (
        select "customer_id",
            coalesce(sum("points") filter (where "state" = ?), 0)::int
                as "balance",
            coalesce(sum("points") filter (where "state" = ?), 0)::int
                as "pending",
            coalesce(-sum("points") filter (where "state" = ?), 0)::int
                as "held"
        from "points_entry" where "deleted_at" is null
        group by "customer_id"
    )
    select "totals".*, "customer"."email", "customer"."first_name",
        "customer"."last_name", (count(*) over ())::int as "total",
        (sum("balance") over ())::int as "sum"
    from "totals"
    join "customer" on "customer"."id" = "totals"."customer_id"
        and "customer"."deleted_at" is null`;

const CONDITIONS = {
    [PointsFilter.All]: '"balance" <> 0',
    [PointsFilter.Expiring]: '"customer_id" = any(?)',
    [PointsFilter.Negative]: '"balance" < 0',
    [PointsFilter.Pending]: '"pending" > 0',
} as const satisfies Readonly<Record<PointsFilter, string>>;

const DUE_LOTS = `
    select distinct "customer_id" from "points_entry"
    where "deleted_at" is null and "state" = ? and "expires_at" <= ?`;

const LONG_UNCHANGED = `
    select "customer_id" from "points_entry"
    where "deleted_at" is null and "state" in (?, ?)
    group by "customer_id"
    having max("created_at") <= ? and sum("points") > 0`;

const text = z.string().nullable();

const Rows = z.object({
    rows: z.array(
        z.object({
            balance: z.number(),
            customer_id: z.string(),
            email: text,
            first_name: text,
            held: z.number(),
            last_name: text,
            pending: z.number(),
            sum: z.number(),
            total: z.number(),
        }),
    ),
});

const Candidates = z.object({
    rows: z.array(z.object({ customer_id: z.string() })),
});

async function readCandidates(
    scope: MedusaContainer,
    { expiryDays, expiry }: PointsSettings,
    limit: Date,
): Promise<string[]> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const found: unknown =
        expiry === PointsExpiry.Rolling
            ? await database.raw(DUE_LOTS, [PointsState.Final, limit])
            : await database.raw(LONG_UNCHANGED, [
                  PointsState.Final,
                  PointsState.Held,
                  subDays(limit, expiryDays),
              ]);
    return Candidates.parse(found).rows.map((row) => row.customer_id);
}

async function readNext(
    points: PointsService,
    customerId: string,
    settings: PointsSettings,
): Promise<{
    readonly expiry: NextExpiry | null;
    readonly isUnknown: boolean;
}> {
    try {
        const expiry = await points.nextExpiry(customerId, settings);
        return { expiry, isUnknown: false };
    } catch (error) {
        captureError(
            new Error('The next expiry of points is unknown', { cause: error }),
        );
        return { expiry: null, isUnknown: true };
    }
}

async function readExpiring(
    scope: MedusaContainer,
    settings: PointsSettings,
): Promise<string[]> {
    if (!settings.enabled || settings.expiry === PointsExpiry.Never) {
        return [];
    }
    const limit = addDays(new Date(), DAYS_AHEAD);
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    const expiring = await mapInGroups(
        await readCandidates(scope, settings, limit),
        CUSTOMERS_AT_ONCE,
        async (id) => {
            const { expiry } = await readNext(points, id, settings);
            return expiry !== null && expiry.at <= limit ? [id] : [];
        },
    );
    return expiring.flat();
}

export async function readPointsList(
    scope: MedusaContainer,
    { filter, page }: PointsListQuestion,
): Promise<FoundBalances> {
    const settings = await readSettings(SettingGroup.Points);
    const values: (number | string | string[])[] = [
        PointsState.Final,
        PointsState.Pending,
        PointsState.Held,
    ];
    if (filter === PointsFilter.Expiring) {
        values.push(await readExpiring(scope, settings));
    }
    values.push(BALANCES_PER_PAGE, (page - 1) * BALANCES_PER_PAGE);
    const direction = filter === PointsFilter.Negative ? 'asc' : 'desc';
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(
            `${TOTALS} where ${CONDITIONS[filter]}
            order by "balance" ${direction}, "customer_id"
            limit ? offset ?`,
            values,
        );
    const { rows } = Rows.parse(found);
    const points = scope.resolve<PointsService>(POINTS_MODULE);
    return {
        customers: await Promise.all(
            rows.map(async (row) => {
                const { expiry, isUnknown } = await readNext(
                    points,
                    row.customer_id,
                    settings,
                );
                return {
                    balance: row.balance,
                    customerId: row.customer_id,
                    email: row.email ?? '',
                    held: row.held,
                    name: [row.first_name, row.last_name]
                        .filter(Boolean)
                        .join(' '),
                    expiryIsUnknown: isUnknown,
                    nextExpiry: expiry && {
                        day: dayOf(expiry.at),
                        points: expiry.points,
                    },
                    pending: row.pending,
                };
            }),
        ),
        sum: rows[0]?.sum ?? 0,
        total: rows[0]?.total ?? 0,
    };
}

const CUSTOMERS_WITH_POINTS = `
    select "customer_id" from "points_entry"
    where "state" = ? and "deleted_at" is null
    group by "customer_id"
    having sum("points") > 0
    order by "customer_id"`;

const CustomerRows = z.object({
    rows: z.array(z.object({ customer_id: z.string() })),
});

export async function readCustomersWithPoints(
    scope: MedusaContainer,
): Promise<string[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(CUSTOMERS_WITH_POINTS, [PointsState.Final]);
    return CustomerRows.parse(found).rows.map((row) => row.customer_id);
}
