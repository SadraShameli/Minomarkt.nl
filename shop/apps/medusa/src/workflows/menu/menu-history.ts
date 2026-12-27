import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import type { Rating } from '@minomarkt/shared/shapes/catalogue';
import { ReviewState } from '@minomarkt/shared/values/people';
import { z } from 'zod';

type OnlyIds = readonly string[] | null;

const LAST_VERSIONS = (condition: string): string => `
    select "product_id" as "id", max("saved_at") as "moment"
    from "catalogue_version"
    where "deleted_at" is null ${condition}
    group by "product_id"`;

const LAST_PRICES = `
    select "variant_id" as "id", greatest(
        max("valid_from") filter (where "valid_from" <= ?),
        max("valid_to") filter (where "valid_to" <= ?)
    ) as "moment"
    from "price_change"
    where "deleted_at" is null and "variant_id" = any(?)
    group by "variant_id"`;

const RATINGS = (condition: string): string => `
    select "dish_id", count("stars")::int as "count",
        sum("stars")::int as "total"
    from "review"
    where "deleted_at" is null and "state" = ? and "stars" is not null
        ${condition}
    group by "dish_id"`;

const Moments = z.object({
    rows: z.array(z.object({ id: z.string(), moment: z.date().nullable() })),
});

const Ratings = z.object({
    rows: z.array(
        z.object({
            count: z.int().positive(),
            dish_id: z.string(),
            total: z.int(),
        }),
    ),
});

async function ask(
    scope: MedusaContainer,
    sql: string,
    values: readonly (Date | string | string[])[],
): Promise<unknown> {
    return scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(sql, values);
}

function toMoments(found: unknown): ReadonlyMap<string, Date> {
    return new Map(
        Moments.parse(found).rows.flatMap(({ id, moment }) =>
            moment === null ? [] : [[id, moment] as const],
        ),
    );
}

export async function readLastVersions(
    scope: MedusaContainer,
    onlyIds: OnlyIds,
): Promise<ReadonlyMap<string, Date>> {
    return toMoments(
        onlyIds === null
            ? await ask(scope, LAST_VERSIONS(''), [])
            : await ask(scope, LAST_VERSIONS('and "product_id" = any(?)'), [
                  [...onlyIds],
              ]),
    );
}

export async function readLastPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
    now: Date,
): Promise<ReadonlyMap<string, Date>> {
    return toMoments(
        await ask(scope, LAST_PRICES, [now, now, [...variantIds]]),
    );
}

export async function readRatings(
    scope: MedusaContainer,
    onlyIds: OnlyIds,
): Promise<ReadonlyMap<string, Rating>> {
    const found =
        onlyIds === null
            ? await ask(scope, RATINGS(''), [ReviewState.Approved])
            : await ask(scope, RATINGS('and "dish_id" = any(?)'), [
                  ReviewState.Approved,
                  [...onlyIds],
              ]);
    return new Map(
        Ratings.parse(found).rows.map(({ count, dish_id, total }) => [
            dish_id,
            { average: total / count, count },
        ]),
    );
}
