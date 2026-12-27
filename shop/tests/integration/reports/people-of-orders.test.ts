import { OrderState } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readPeopleOfOrders } from '@minomarkt/medusa/src/workflows/reports/read/standard/people';
import {
    type InventedOrder,
    makeCustomer,
    makeOrder,
} from '../customers/invented-people.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let minutes = 0;

function order(values: InventedOrder): Promise<string> {
    minutes += 1;
    return makeOrder(shop.scope, {
        placedAt: new Date(Date.UTC(2027, 0, 1, 12, minutes)),
        ...values,
    });
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(() => shop?.stop());

describe('who ordered before', () => {
    it('follows a guest along address and phone number', async () => {
        const first = await order({
            email: 'keten@example.test',
            phone: '+31612345601',
        });
        const second = await order({
            email: 'keten@example.test',
            phone: '+31612345602',
        });
        const third = await order({ phone: '+31612345602' });
        const other = await order({ email: 'ander@example.test' });
        const people = await readPeopleOfOrders(shop.scope, [third, other]);
        expect(people.get(third)).toEqual({
            isFirst: false,
            personId: people.get(first)?.personId,
        });
        expect(people.get(second)?.personId).toBe(
            people.get(first)?.personId,
        );
        expect(people.get(first)?.isFirst).toBe(true);
        expect(people.get(other)?.isFirst).toBe(true);
        expect(people.size).toBe(4);
    });

    it('keeps an account apart from a guest with its address', async () => {
        const email = 'account@example.test';
        const customerId = await makeCustomer(shop.scope, { email });
        const guest = await order({ email });
        const account = await order({ customerId, email });
        const again = await order({ customerId, email: 'nieuw@example.test' });
        const people = await readPeopleOfOrders(shop.scope, [guest, again]);
        expect(people.get(guest)?.isFirst).toBe(true);
        expect(people.get(account)?.isFirst).toBe(true);
        expect(people.get(again)).toEqual({
            isFirst: false,
            personId: people.get(account)?.personId,
        });
    });

    it('does not count an order that was never received', async () => {
        const email = 'nooit@example.test';
        await order({ email, state: OrderState.PaymentExpired });
        const paid = await order({ email });
        const people = await readPeopleOfOrders(shop.scope, [paid]);
        expect(people.get(paid)?.isFirst).toBe(true);
    });
});
