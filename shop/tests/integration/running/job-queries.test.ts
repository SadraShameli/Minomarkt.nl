import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { readUnfinishedOrders } from '@minomarkt/medusa/src/workflows/place/unfinished-orders';
import { type StartedShop, startShop } from '../start.ts';

const Plan = z.object({
    rows: z.array(z.object({ 'QUERY PLAN': z.string() })),
});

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
        'IDX_order_record_asked_account',
        `select "id" from "order_record"
        where "wants_account" = true and "received_at" < now()
            and "deleted_at" is null`,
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
        'IDX_message_sms_to_follow',
        `select "id" from "message"
        where "channel" = 'sms' and "state" = 'sent' and "result" is null
            and "service_number" is not null and "sent_at" > now()
            and "deleted_at" is null`,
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

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop?.stop());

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

describe('what the jobs read every few minutes', () => {
    it.each(QUERIES)('can use %s', async (index, query) => {
        const found: unknown = await database().transaction(
            async (transaction) => {
                await transaction.raw('set local enable_seqscan = off');
                await transaction.raw('set local enable_sort = off');
                return transaction.raw(`explain ${query}`);
            },
        );
        const plan = Plan.parse(found)
            .rows.map((row) => row['QUERY PLAN'])
            .join(' ');
        expect(plan).toContain(index);
    });

    it('knows how rare an unfinished order is', async () => {
        const known = await database()('pg_statistic_ext')
            .where({ stxname: 'STAT_order_placing' })
            .select('stxname');
        expect(known).toHaveLength(1);
    });

    it('leaves out moved, finished and cancelled orders', async () => {
        const unfinished = await makeOrder({ placing: { way: 'cash' } });
        const cancelled = await makeOrder({ placing: { way: 'cash' } });
        await makeOrder({ old_id: 600_123 });
        await makeOrder(null);
        await database()('order')
            .where({ id: cancelled })
            .update({ status: 'canceled' });
        expect(
            await readUnfinishedOrders(shop.scope, new Date()),
        ).toEqual([unfinished]);
        expect(
            await readUnfinishedOrders(
                shop.scope,
                subMinutes(new Date(), 11),
            ),
        ).toEqual([]);
    });
});
