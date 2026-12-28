import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { readUnfinishedOrders } from '@minomarkt/medusa/src/workflows/place/unfinished-orders';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ANSWERS_THE_QUESTION, useOfIndex } from '../query-plan.ts';
import { type StartedShop, startShop } from '../start.ts';

const ROWS: Readonly<Record<string, readonly string[]>> = {
    IDX_action_log_details: [
        `insert into "action_log" (
            "id", "key", "person", "role", "channel", "action",
            "subject", "result", "details", "time"
        )
        select 'log_' || n, 'key_' || n, 'person', 'owner', 'dashboard',
            'order.step', 'order_' || n, 'done',
            jsonb_build_object('orderId', 'order_' || n), now()
        from generate_series(1, 5000) as n`,
        'analyze "action_log"',
    ],
    IDX_mollie_payment_updated_at: [
        `insert into "mollie_payment" (
            "id", "order_id", "amount_cents", "updated_at"
        )
        select 'molpay_' || n, 'order_' || n, 500, now() - interval '1 day'
        from generate_series(1, 5000) as n`,
        'analyze "mollie_payment"',
    ],
};

const QUERIES = [
    [
        'IDX_order_unfinished',
        `select "id" from "order"
        where "metadata"->'placing' is not null and "status" <> 'canceled'
            and "deleted_at" is null and "created_at" < now()`,
    ],
    [
        'IDX_order_record_updated_at',
        `select "id" from "order_record" where "deleted_at" is null
        order by "updated_at" desc limit 50`,
    ],
    [
        'IDX_reservation_item_held',
        `select "id" from "reservation_item"
        where "quantity" > 0 and "external_id" like 'ordli_%:%'
            and "created_at" < now() and "deleted_at" is null`,
    ],
    [
        'IDX_pickup_booking_starts_at',
        `select "id" from "pickup_booking"
        where "order_id" is not null and "state" = 'active'
            and "starts_at" > now() and "deleted_at" is null`,
    ],
    [
        'IDX_pickup_booking_ends_at',
        `select "id" from "pickup_booking"
        where "order_id" is not null and "state" = 'active'
            and "ends_at" < now() and "deleted_at" is null`,
    ],
    [
        'IDX_pickup_booking_of_order',
        `select "id" from "pickup_booking"
        where "order_id" in ('one', 'two') and "deleted_at" is null`,
    ],
    [
        'IDX_pickup_booking_last_move',
        `select "id" from "pickup_booking"
        where "last_move" is not null and "updated_at" >= now()
            and "deleted_at" is null`,
    ],
    [
        'IDX_order_contact_change',
        `select "id" from "order"
        where "metadata"->'contact_change' is not null
            and "deleted_at" is null and "updated_at" >= now()`,
    ],
    [
        'IDX_message_kind_created_at',
        `select "id" from "message"
        where "kind" = 'dish_no_vat' and "place" = 'dashboard'
            and "deleted_at" is null`,
    ],
    [
        'IDX_message_sent_with_values',
        `select "id" from "message"
        where "state" = 'sent' and "values" is not null
            and "sent_at" < now() and "deleted_at" is null`,
    ],
    [
        'IDX_message_last_sent',
        `select "id" from "message"
        where "channel" = 'telegram' and "state" = 'sent'
            and "deleted_at" is null
        order by "sent_at" desc limit 1`,
    ],
    [
        'IDX_message_last_error',
        `select "id" from "message"
        where "channel" = 'email' and "last_error" is not null
            and "deleted_at" is null
        order by "updated_at" desc limit 1`,
    ],
    [
        'IDX_message_created_at',
        `select "id" from "message"
        where "created_at" >= now() and "deleted_at" is null
        order by "created_at" desc limit 100`,
    ],
    [
        'IDX_message_service_number',
        `select "id" from "message"
        where "place" = 'chat' and "service_number" = '1'
            and "deleted_at" is null`,
    ],
    [
        'IDX_job_run_job_complete_started_at',
        `select "id" from "job_run"
        where "job" = 'messages' and "complete" = true
            and "deleted_at" is null
        order by "started_at" desc limit 1`,
    ],
    [
        'IDX_order_note_created_at',
        `select "id" from "order_note"
        where "created_at" >= now() and "deleted_at" is null`,
    ],
    [
        'IDX_order_state_change_changed_at',
        `select "id" from "order_state_change"
        where "changed_at" >= now() and "deleted_at" is null`,
    ],
    [
        'IDX_mollie_payment_updated_at',
        `select "id" from "mollie_payment"
        where ("updated_at" >= now() or "id" in ('one', 'two'))
            and "deleted_at" is null`,
    ],
    [
        'IDX_refund_record_updated_at',
        `select "id" from "refund_record"
        where "updated_at" >= now() and "deleted_at" is null`,
    ],
    [
        'IDX_customer_profile_updated_at',
        `select "id" from "customer_profile"
        where "updated_at" >= now() and "deleted_at" is null`,
    ],
    [
        'IDX_print_job_last_done',
        `select "id" from "print_job"
        where "state" in ('submitted', 'cancelled')
            and "deleted_at" is null
        order by "updated_at" desc limit 100`,
    ],
    [
        'IDX_outside_copy_service_lease_until',
        `select "id" from "outside_copy"
        where "service" = 'brevo' and "lease_until" < now()
            and "deleted_at" is null`,
    ],
    [
        'IDX_mollie_payment_not_settled',
        `select "id" from "mollie_payment"
        where "outcome" = 'none' and "state" in ('open', 'paid')
            and "deleted_at" is null`,
    ],
] as const;

const EXPRESSION_QUERIES = [
    [
        'IDX_reservation_item_external_id_words',
        `select "id" from "reservation_item"
        where ("external_id" like 'ordli_01INVENTED:%'
                or "external_id" like 'ordli_02INVENTED:%')
            and "deleted_at" is null`,
    ],
    [
        'IDX_cart_entered',
        `select "id" from "cart"
        where "metadata"->>'entered' = 'invented' and "deleted_at" is null`,
    ],
    [
        'IDX_auth_identity_customer',
        `select "id" from "auth_identity"
        where "app_metadata"->>'customer_id' = 'cus_invented'
            and "deleted_at" is null`,
    ],
    [
        'IDX_order_record_visitor',
        `select "id" from "order_record"
        where "measuring"->>'clientId' = '1.2' and "deleted_at" is null`,
    ],
    [
        'IDX_action_log_details',
        `select "id" from "action_log"
        where ("subject" = 'order_1'
                or "details" @> '{"orderId":"order_1"}'
                or "details" @> '{"orders":["order_1"]}')
            and "deleted_at" is null`,
    ],
    [
        'IDX_document_number_series',
        `select max(split_part("number", '-', 3)::int) from "document"
        where "kind" = 'receipt' and "number" like 'BON-2026-%'`,
    ],
] as const;

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop.stop());

function database() {
    return shop.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
}

async function makeOrder(metadata: Record<string, unknown> | null) {
    const { id } = await shop.scope
        .resolve(Modules.ORDER)
        .createOrders({ currency_code: 'eur' });
    await database()('order')
        .where({ id })
        .update({
            created_at: subMinutes(new Date(), 10),
            metadata: metadata && JSON.stringify(metadata),
        });
    return id;
}

function useOf(index: string, query: string): Promise<string> {
    return useOfIndex(shop.scope, { index, query, rows: ROWS[index] });
}

describe('what customers and staff ask', () => {
    it.each(EXPRESSION_QUERIES)('can use %s', async (index, query) => {
        const use = await useOf(index, query);
        expect(use).toContain(index);
        expect(use).toMatch(ANSWERS_THE_QUESTION);
    });
});

describe('what the jobs read every few minutes', () => {
    it.each(QUERIES)('can use %s', async (index, query) => {
        const use = await useOf(index, query);
        expect(use).toContain(index);
        expect(use).toMatch(ANSWERS_THE_QUESTION);
    });

    it('knows how rare an unfinished order is', async () => {
        const known = await database()('pg_statistic_ext')
            .where({ stxname: 'STAT_order_placing' })
            .select('stxname');
        expect(known).toHaveLength(1);
    });

    it('leaves out finished and cancelled orders', async () => {
        const unfinished = await makeOrder({ placing: { way: 'cash' } });
        const cancelled = await makeOrder({ placing: { way: 'cash' } });
        await makeOrder({ note: 'invented' });
        await makeOrder(null);
        await database()('order')
            .where({ id: cancelled })
            .update({ status: 'canceled' });
        expect(await readUnfinishedOrders(shop.scope, new Date())).toEqual([
            unfinished,
        ]);
        expect(
            await readUnfinishedOrders(shop.scope, subMinutes(new Date(), 11)),
        ).toEqual([]);
    });
});
