import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { readShopFigures } from '@minomarkt/medusa/src/workflows/running/read/shop-figures';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const COPIES = `
    insert into "outside_copy" (
        "id", "service", "subject", "sent_at", "next_attempt_at",
        "failing_since"
    ) values
        ('one', 'algolia', 'dish_one', now() - interval '3 hours',
            now(), now() - interval '2 hours'),
        ('two', 'brevo', 'person_one', null,
            now(), now() - interval '2 hours'),
        ('three', 'brevo', 'person_two', now(), null, null),
        ('four', 'merchant', 'dish_one', null, null,
            now() - interval '2 hours')
`;

const MESSAGES = `
    insert into "message" (
        "id", "key", "kind", "channel", "subject", "state", "due_at",
        "attempts"
    ) values
        ('one', 'one', 'invented', 'email', 'x', 'open', now(), 0),
        ('two', 'two', 'invented', 'email', 'x', 'open',
            now() + interval '1 hour', 3),
        ('three', 'three', 'invented', 'email', 'x', 'open',
            now() + interval '1 hour', 0),
        ('four', 'four', 'invented', 'email', 'x', 'failed', now(), 5),
        ('five', 'five', 'invented', 'email', 'x', 'failed',
            now() - interval '2 days', 5)
`;

const PAYMENTS = `
    insert into "mollie_payment" (
        "id", "order_id", "amount_cents", "state", "paid_at", "ended_at"
    ) values
        ('one', 'one', 500, 'paid', now(), null),
        ('two', 'two', 500, 'failed', null, now()),
        ('three', 'three', 500, 'expired', null, now())
`;

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
    const database = shop.scope.resolve(
        ContainerRegistrationKeys.PG_CONNECTION,
    );
    for (const rows of [COPIES, MESSAGES, PAYMENTS]) {
        await database.raw(rows);
    }
});

afterAll(() => shop.stop());

it('counts what waits, fails and was paid today', async () => {
    const { messages, orders, outside, payments } = await readShopFigures(
        shop.scope,
    );
    expect(messages).toEqual([{ channel: 'email', failed: 1, waiting: 2 }]);
    expect(orders).toEqual({ cancelled: 0, placed: 0, received: 0 });
    expect(payments).toEqual({ failed: 1, paid: 1 });
    const failing = Object.fromEntries(
        outside.map((row) => [row.service, Math.round(row.failing / 3600)]),
    );
    expect(failing).toEqual({ algolia: 2, brevo: 0, merchant: 0 });
});
