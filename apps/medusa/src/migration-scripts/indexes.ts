import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { HELD_CHOICES_INDEX } from '~/workflows/catalogue/check-choice-stock';
import {
    PERSON_INDEXES,
    SEARCH_INDEXES,
} from '~/workflows/customers/read/person-rows';
import {
    CHANGED_CONTACTS_INDEX,
    CHANGED_CONTACTS_STATISTIC,
} from '~/workflows/orders/follow-contact';
import {
    UNFINISHED_ORDERS_INDEX,
    UNFINISHED_ORDERS_STATISTIC,
} from '~/workflows/place/unfinished-orders';
import { ORDER_SEARCH_INDEXES } from '~/workflows/staff-orders/read/order-search';

const INDEXES: readonly string[] = [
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
    ...SEARCH_INDEXES,
    ...ORDER_SEARCH_INDEXES,
    CHANGED_CONTACTS_INDEX,
    CHANGED_CONTACTS_STATISTIC,
    UNFINISHED_ORDERS_INDEX,
    UNFINISHED_ORDERS_STATISTIC,
    HELD_CHOICES_INDEX,
];

export default async function makeIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    for (const statement of INDEXES) {
        await database.raw(statement);
    }
}
