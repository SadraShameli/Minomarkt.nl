import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { PointsState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const CUSTOMERS_WITH_POINTS = `
    select "customer_id" from "points_entry"
    where "state" = ? and "deleted_at" is null
    group by "customer_id"
    having sum("points") > 0
    order by "customer_id"`;

const Rows = z.object({
    rows: z.array(z.object({ customer_id: z.string() })),
});

export async function readCustomersWithPoints(
    scope: MedusaContainer,
): Promise<string[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(CUSTOMERS_WITH_POINTS, [PointsState.Final]);
    return Rows.parse(found).rows.map((row) => row.customer_id);
}
