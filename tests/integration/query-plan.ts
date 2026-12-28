import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

const Names = z.object({ rows: z.array(z.object({ name: z.string() })) });

const Plan = z.object({
    rows: z.array(z.object({ 'QUERY PLAN': z.string() })),
});

const OTHER_INDEXES = `
    select "other"."indexrelid"::regclass::text as "name"
    from "pg_index" as "wanted"
    join "pg_index" as "other" using ("indrelid")
    where "wanted"."indexrelid" = ?::regclass
        and "other"."indexrelid" <> "wanted"."indexrelid"
        and not exists (
            select 1 from "pg_constraint"
            where "conindid" = "other"."indexrelid"
        )`;

export const ANSWERS_THE_QUESTION = /Index Cond|Index Scan Backward/;

export interface AskedPlan {
    readonly bindings?: readonly (Date | number | string | string[])[];
    readonly index: string;
    readonly query: string;
    readonly rows?: readonly string[] | undefined;
}

export async function useOfIndex(
    scope: MedusaContainer,
    { bindings = [], index, query, rows }: AskedPlan,
): Promise<string> {
    const transaction = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .transaction();
    try {
        if (rows === undefined) {
            const others: unknown = await transaction.raw(OTHER_INDEXES, [
                `"${index}"`,
            ]);
            for (const { name } of Names.parse(others).rows) {
                await transaction.raw(`drop index ${name}`);
            }
        }
        for (const statement of rows ?? []) {
            await transaction.raw(statement);
        }
        await transaction.raw('set local enable_seqscan = off');
        await transaction.raw('set local enable_sort = off');
        const found: unknown = await transaction.raw(
            `explain (costs off) ${query}`,
            [...bindings],
        );
        const lines = Plan.parse(found).rows.map((row) => row['QUERY PLAN']);
        const place = lines.findIndex((line) => line.includes(index));
        return place === -1
            ? lines.join('\n')
            : lines.slice(place, place + 2).join('\n');
    } finally {
        await transaction.rollback();
    }
}
