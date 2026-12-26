import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '../../../src/lib/person-key.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { readOrdersToClaim } from '../../../src/workflows/account/claim-orders.ts';
import { isConfirmed } from '../../../src/workflows/account/email-address.ts';

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-key-with-enough-characters',
    }),
}));

const EMAIL = 'noor@example.test';

const listOrderRecords = vi.fn();
const graph = vi.fn();
const parts: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph },
    [ORDERS_MODULE]: { listOrderRecords },
};
const scope = {
    resolve: (name: string) => parts[name],
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    listOrderRecords.mockResolvedValue([
        { order_id: 'order_1' },
        { order_id: 'order_2' },
        { order_id: 'order_3' },
    ]);
    graph.mockResolvedValue({
        data: [
            { customer: null, id: 'order_3' },
            { customer: { has_account: true }, id: 'order_2' },
            { customer: { has_account: false }, id: 'order_1' },
        ],
    });
});

describe('the orders that can be added', () => {
    it('are those without an account, oldest first', async () => {
        expect(await readOrdersToClaim(scope, ` ${EMAIL.toUpperCase()}`)).toEqual(
            ['order_1', 'order_3'],
        );
        expect(listOrderRecords.mock.calls[0]?.[0]).toEqual({
            email_key: personKeys({ email: EMAIL }).emailKey,
        });
    });

    it('are none without an address, without asking', async () => {
        expect(await readOrdersToClaim(scope, '')).toEqual([]);
        expect(listOrderRecords).not.toHaveBeenCalled();
    });
});

describe('a confirmed address', () => {
    it.each([
        [EMAIL, EMAIL, true],
        ['Noor@Example.test ', EMAIL, true],
        [EMAIL, 'old@example.test', false],
        [EMAIL, null, false],
        [null, null, false],
        ['', '', false],
    ])('%j next to %j is %s', (email, confirmed, answer) => {
        expect(isConfirmed(email, confirmed)).toBe(answer);
    });
});
