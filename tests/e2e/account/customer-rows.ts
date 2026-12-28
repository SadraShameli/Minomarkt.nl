import { z } from 'zod';

import { inDatabase } from '../access/own-staff.ts';

const KeptAllergens = z.object({
    allergens: z.array(z.string()).nullable(),
    allergens_consent_at: z.date().nullable(),
    allergens_consent_text: z.string().nullable(),
});

const Count = z.object({ count: z.coerce.number() });

export function unconfirmEmail(email: string) {
    return inDatabase(
        (sql) =>
            sql`update "customer_profile" set "confirmed_email" = null where "customer_id" in (select "id" from "customer" where "email" = ${email} and "has_account")`,
    );
}

export function keepAllergensWithoutConsent(
    email: string,
    ids: readonly string[],
) {
    return inDatabase(
        (sql) =>
            sql`update "customer_profile" set "allergens" = string_to_array(${ids.join(',')}, ','), "allergens_consent_at" = null, "allergens_consent_text" = null where "customer_id" in (select "id" from "customer" where "email" = ${email} and "has_account")`,
    );
}

export function readAllergens(email: string) {
    return inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select "allergens", "allergens_consent_at", "allergens_consent_text" from "customer_profile" where "customer_id" in (select "id" from "customer" where "email" = ${email} and "has_account")`;
        return KeptAllergens.parse(row);
    });
}

export function countAccounts(email: string): Promise<number> {
    return inDatabase(async (sql) => {
        const [row] = await sql<
            unknown[]
        >`select count(*) as "count" from "customer" where "email" = ${email} and "has_account" and "deleted_at" is null`;
        return Count.parse(row).count;
    });
}

export function forgetDishOfOrder(orderId: string, address: string) {
    return inDatabase(
        (sql) =>
            sql`update "order_line_item" set "product_id" = null, "variant_id" = null where "id" in (select "item_id" from "order_item" where "order_id" = ${orderId}) and "product_id" in (select "id" from "product" where "handle" = ${address})`,
    );
}

export function forgetPackageOfOrder(orderId: string) {
    return inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`update "order_line_item" set "metadata" = jsonb_set("metadata", '{package,packageId}', 'null') where "id" in (select "item_id" from "order_item" where "order_id" = ${orderId}) and jsonb_typeof("metadata" -> 'package') = 'object'`;
            await work`update "order_item" set "metadata" = jsonb_set("metadata", '{package,packageId}', 'null') where "order_id" = ${orderId} and jsonb_typeof("metadata" -> 'package') = 'object'`;
        }),
    );
}
