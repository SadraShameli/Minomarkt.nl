import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

export const TABLES_OF_NOW = [
    'choice',
    'choice_group',
    'choices_choice_dish_dish_term',
    'dish_choice',
    'dish_choice_group',
    'dish_details',
    'dish_term',
    'inventory_item',
    'inventory_level',
    'package_details',
    'package_item',
    'price',
    'price_change',
    'price_list',
    'price_list_rule',
    'price_rule',
    'price_set',
    'product',
    'product_product_dish_dish_term',
    'product_type',
    'product_variant',
    'product_variant_inventory_item',
    'product_variant_price_set',
] as const;

const VERSIONS_OF_ROWS = TABLES_OF_NOW.map(
    (table) => `
        select hash_record_extended(row(tableoid, ctid, xmin), 0) as "row"
        from "${table}"`,
).join(' union all ');

const VERSION = `
    select coalesce(sum("row"), 0)::text as "version"
    from (${VERSIONS_OF_ROWS}) as "rows"`;

const Answer = z.object({
    rows: z.tuple([z.object({ version: z.string() })]),
});

export async function readMenuVersion(scope: MedusaContainer): Promise<string> {
    const [{ version }] = Answer.parse(
        await scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(VERSION),
    ).rows;
    return version;
}
