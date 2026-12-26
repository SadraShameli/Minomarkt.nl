import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { DIGITS_OF_PHONE } from '../../../apps/medusa/src/workflows/customers/read/person-rows.ts';
import { type StartedShop, startShop } from '../start.ts';

const Plan = z.object({
    rows: z.array(z.object({ 'QUERY PLAN': z.string() })),
});

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop?.stop());

describe('searching by phone', () => {
    it.each([
        ['order_address', 'IDX_order_address_phone_digits'],
        ['customer', 'IDX_customer_phone_digits'],
    ])('can use the index of %s', async (table, index) => {
        const database = shop.scope.resolve(
            ContainerRegistrationKeys.PG_CONNECTION,
        );
        const found: unknown = await database.transaction(
            async (transaction) => {
                await transaction.raw('set local enable_seqscan = off');
                return transaction.raw(
                    `explain select 1 from "${table}"
                    where ${DIGITS_OF_PHONE('"phone"')} like '%345678%'`,
                );
            },
        );
        const plan = Plan.parse(found)
            .rows.map((row) => row['QUERY PLAN'])
            .join(' ');
        expect(plan).toContain(index);
    });
});
