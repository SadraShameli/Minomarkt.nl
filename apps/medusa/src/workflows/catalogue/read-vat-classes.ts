import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

const CLASSES = (condition: string): string => `
    select "rule"."reference_id" as "id", "rate"."code" as "class"
    from "tax_rate_rule" as "rule"
    join "tax_rate" as "rate" on "rate"."id" = "rule"."tax_rate_id"
    where "rule"."deleted_at" is null and "rate"."deleted_at" is null
        and "rule"."reference" = 'product'
        and "rate"."code" = any(?) ${condition}
    order by "rule"."id"`;

const Classes = z.object({
    rows: z.array(z.object({ class: z.enum(VatClass), id: z.string() })),
});

export async function readVatClasses(
    scope: MedusaContainer,
    productIds: readonly string[] | null,
): Promise<ReadonlyMap<string, VatClass>> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const known = Object.values(VatClass);
    const found: unknown =
        productIds === null
            ? await database.raw(CLASSES(''), [known])
            : await database.raw(
                  CLASSES('and "rule"."reference_id" = any(?)'),
                  [known, [...productIds]],
              );
    return new Map(Classes.parse(found).rows.map((row) => [row.id, row.class]));
}
