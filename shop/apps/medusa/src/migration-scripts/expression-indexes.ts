import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { PERSON_INDEXES } from '../workflows/customers/read/person-rows.ts';

const EXPRESSION_INDEXES: readonly string[] = [
    'create extension if not exists pg_trgm',
    `create index if not exists "IDX_reservation_item_external_id_words"
        on "reservation_item" using gin ("external_id" gin_trgm_ops)
        where "external_id" is not null and "deleted_at" is null`,
    `create index if not exists "IDX_cart_entered"
        on "cart" (("metadata"->>'entered'))
        where "metadata"->>'entered' is not null and "deleted_at" is null`,
    `create index if not exists "IDX_auth_identity_customer"
        on "auth_identity" (("app_metadata"->>'customer_id'))
        where "app_metadata"->>'customer_id' is not null
            and "deleted_at" is null`,
    `create index if not exists "IDX_order_record_visitor"
        on "order_record" (("measuring"->>'clientId'))
        where "measuring"->>'clientId' is not null
            and "deleted_at" is null`,
    `create index if not exists "IDX_action_log_details"
        on "action_log" using gin ("details" jsonb_path_ops)
        where "deleted_at" is null`,
    `create index if not exists "IDX_document_number_series"
        on "document" ("kind", "number" text_pattern_ops)`,
    ...PERSON_INDEXES,
];

export default async function makeExpressionIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    for (const statement of EXPRESSION_INDEXES) {
        await database.raw(statement);
    }
}
