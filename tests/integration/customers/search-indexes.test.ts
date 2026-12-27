import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    DIGITS_OF_PHONE,
    EMAIL_OF_ORDER,
} from '@minomarkt/medusa/src/workflows/customers/read/person-rows';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { type StartedShop, startShop } from '../start.ts';

const Plan = z.object({
    rows: z.array(z.object({ 'QUERY PLAN': z.string() })),
});

let shop: StartedShop;

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop.stop());

const PHONE = `${DIGITS_OF_PHONE('"phone"')} like '%345678%'`;
const EMAIL = `${EMAIL_OF_ORDER('"email"')} = any('{anna@example.test}')`;

describe('searching for people', () => {
    it.each([
        ['order_address', PHONE, 'IDX_order_address_phone_digits'],
        ['customer', PHONE, 'IDX_customer_phone_digits'],
        ['customer', EMAIL, 'IDX_customer_clean_email'],
        ['order', EMAIL, 'IDX_order_clean_email'],
        ...['first_name', 'last_name', 'email', 'company_name'].map(
            (column) =>
                [
                    'customer',
                    `"${column}" ilike '%verzonnen%'`,
                    `IDX_customer_${column}_words`,
                ] as const,
        ),
    ] as const)(
        'in %s by %s can use its index',
        async (table, condition, index) => {
            const database = shop.scope.resolve(
                ContainerRegistrationKeys.PG_CONNECTION,
            );
            const found: unknown = await database.transaction<unknown>(
                async (transaction) => {
                    await transaction.raw('set local enable_seqscan = off');
                    return transaction.raw(
                        `explain select 1 from "${table}"
                        where ${condition}`,
                    );
                },
            );
            const plan = Plan.parse(found)
                .rows.map((row) => row['QUERY PLAN'])
                .join(' ');
            expect(plan).toContain(index);
        },
    );
});
