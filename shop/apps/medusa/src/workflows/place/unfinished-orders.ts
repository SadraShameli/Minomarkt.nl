import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

const PLACING = `"metadata"->'placing'`;

const IS_UNFINISHED = `${PLACING} is not null
    and "status" <> 'canceled'
    and "deleted_at" is null`;

const UNFINISHED_ORDERS = `
    select "id" from "order"
    where ${IS_UNFINISHED} and "created_at" < ?
    order by "created_at"`;

export const UNFINISHED_ORDERS_INDEX = `
    create index if not exists "IDX_order_unfinished"
        on "order" ("created_at")
        where ${IS_UNFINISHED}`;

export const UNFINISHED_ORDERS_STATISTIC = `
    create statistics if not exists "STAT_order_placing"
        on (${PLACING}) from "order"`;

const Rows = z.object({ rows: z.array(z.object({ id: z.string() })) });

export async function readUnfinishedOrders(
    scope: MedusaContainer,
    madeBefore: Date,
): Promise<string[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(UNFINISHED_ORDERS, [madeBefore]);
    return Rows.parse(found).rows.map(({ id }) => id);
}
