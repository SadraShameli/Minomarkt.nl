import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import algolia, {
    CHANGED_DOCUMENTS,
} from '@minomarkt/medusa/src/integrations/algolia';
import { noteFailed, noteSent } from '@minomarkt/medusa/src/lib/outside-copy';
import { readShopFigures } from '@minomarkt/medusa/src/workflows/running/read/shop-figures';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const COPIES = `
    insert into "outside_copy" (
        "id", "service", "subject", "sent_at", "next_attempt_at",
        "failing_since"
    ) values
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

const ONE_BAD_RECEIVER = `
    insert into "message" (
        "id", "key", "kind", "channel", "subject", "state", "due_at",
        "attempts", "created_at", "sent_at"
    ) values
        ('bad', 'bad', 'invented', 'sms', 'x', 'open', now(), 4,
            now() - interval '2 hours', null),
        ('good', 'good', 'invented', 'sms', 'x', 'sent', now(), 1,
            now() - interval '1 hour', now() - interval '1 hour')
`;

const TWO_HOURS_LATER = `
    update "outside_copy" set
        "sent_at" = "sent_at" - interval '3 hours',
        "failing_since" = "failing_since" - interval '2 hours'
    where "service" = 'algolia'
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
    for (const rows of [COPIES, MESSAGES, ONE_BAD_RECEIVER, PAYMENTS]) {
        await database.raw(rows);
    }
});

afterAll(() => shop.stop());

async function refuseForTwoHours(): Promise<void> {
    const subject = CHANGED_DOCUMENTS;
    const { service } = algolia;
    await noteSent(shop.scope, { fingerprint: null, service, subject });
    await noteFailed(shop.scope, algolia, subject, new Error('No quota left'));
    await shop.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(TWO_HOURS_LATER);
}

it('counts what waits, fails and was paid today', async () => {
    await refuseForTwoHours();
    const { messages, orders, outside, payments } = await readShopFigures(
        shop.scope,
    );
    expect(messages.map(({ channel, ...counts }) => [channel, counts])).toEqual(
        expect.arrayContaining([
            ['email', { failed: 1, stuck: expect.any(Number), waiting: 2 }],
            ['sms', { failed: 0, stuck: 0, waiting: 1 }],
        ]),
    );
    expect(orders).toEqual({ cancelled: 0, placed: 0, received: 0 });
    expect(payments).toEqual({ failed: 1, paid: 1 });
    const failing = Object.fromEntries(
        outside.map((row) => [row.service, Math.round(row.failing / 3600)]),
    );
    expect(failing).toEqual({ algolia: 2, brevo: 0, merchant: 0 });
});
