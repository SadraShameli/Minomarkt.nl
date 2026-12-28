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

const RATINGS = (condition: string): string => `
    select "dish_id", count("stars")::int as "count",
        sum("stars")::int as "total"
    from "review"
    where "deleted_at" is null and "state" = ? and "stars" is not null
        ${condition}
    group by "dish_id"`;

const Moments = z.object({
    rows: z.array(z.object({ id: z.string(), moment: z.date() })),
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
    values: readonly (string | string[])[],
): Promise<unknown> {
    return scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(sql, values);
}

export async function readLastVersions(
    scope: MedusaContainer,
    onlyIds: OnlyIds,
): Promise<ReadonlyMap<string, Date>> {
    const found =
        onlyIds === null
            ? await ask(scope, LAST_VERSIONS(''), [])
            : await ask(scope, LAST_VERSIONS('and "product_id" = any(?)'), [
                  [...onlyIds],
              ]);
    return new Map(
        Moments.parse(found).rows.map(({ id, moment }) => [id, moment]),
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
