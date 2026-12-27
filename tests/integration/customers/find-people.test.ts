import {
    findAccountId,
    findPeople,
    MOST_PEOPLE,
} from '@minomarkt/medusa/src/workflows/customers/read/find-people';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const PHONE = '+31612345678';

let shop: StartedShop;
let accountId: string;
let phoneOrder: string;

beforeAll(async () => {
    shop = await startShop();
    accountId = await makeCustomer(shop.scope, {
        email: 'sem@example.test',
        first_name: 'Sem',
        last_name: 'Voorbeeld',
    });
    phoneOrder = await makeOrder(shop.scope, {
        phone: PHONE,
        placedAt: new Date('2027-01-01T12:00:00Z'),
    });
    await makeOrder(shop.scope, {
        phone: '06 12 34 56 78',
        placedAt: new Date('2027-01-02T12:00:00Z'),
        state: OrderState.Cancelled,
    });
    await makeOrder(shop.scope, {
        customerId: accountId,
        email: 'sem@example.test',
        placedAt: new Date('2027-01-03T12:00:00Z'),
    });
    await makeOrder(shop.scope, {
        email: 'Sem@Example.test',
        firstName: 'Sem',
        placedAt: new Date('2027-01-04T12:00:00Z'),
    });
    await makeOrder(shop.scope, {
        email: 'sem@example.test',
        firstName: 'Sem',
        placedAt: new Date('2027-01-05T12:00:00Z'),
    });
});

afterAll(() => shop.stop());

describe('findAccountId', () => {
    it('knows an account by its id and its whole address', async () => {
        expect(await findAccountId(shop.scope, accountId)).toBe(accountId);
        expect(await findAccountId(shop.scope, 'Sem@example.test')).toBe(
            accountId,
        );
        expect(await findAccountId(shop.scope, 'sem@example')).toBeNull();
    });
});

describe('findPeople', () => {
    it.each(['06 12 34 56 78', '0612345678', PHONE, '345678'])(
        'finds a guest with only a phone number by %s',
        async (words) => {
            const people = await findPeople(shop.scope, words);
            expect(people).toHaveLength(1);
            expect(people[0]).toMatchObject({
                customerId: null,
                guestKey: phoneOrder,
                kind: ActorKind.Guest,
                orders: 2,
                pickedUpOrders: 1,
            });
        },
    );

    it('shows an account and a guest with one address next to each other', async () => {
        const people = await findPeople(shop.scope, 'SEM@example');
        expect(
            people.map(({ kind, orders, sameEmailAsAnother }) => ({
                kind,
                orders,
                sameEmailAsAnother,
            })),
        ).toEqual([
            { kind: ActorKind.Guest, orders: 2, sameEmailAsAnother: true },
            { kind: ActorKind.Customer, orders: 1, sameEmailAsAnother: true },
        ]);
    });

    it('looks at addresses when no phone number fits', async () => {
        await makeOrder(shop.scope, { email: '998877@example.test' });
        const [person] = await findPeople(shop.scope, '998877');
        expect(person?.contact.email).toBe('998877@example.test');
    });

    it('needs every word', async () => {
        const [person] = await findPeople(shop.scope, 'voorbeeld sem');
        expect(person?.customerId).toBe(accountId);
        expect(await findPeople(shop.scope, 'sem niemand')).toEqual([]);
        const [guest] = await findPeople(shop.scope, 'example verzonnen sem');
        expect(guest?.kind).toBe(ActorKind.Guest);
    });

    it('reads signs of a pattern as plain signs', async () => {
        expect(await findPeople(shop.scope, '%%')).toEqual([]);
    });

    it('gives the newest accounts without a word', async () => {
        const people = await findPeople(shop.scope, '');
        expect(people.map(({ kind }) => kind)).not.toContain(ActorKind.Guest);
        expect(people.map(({ customerId }) => customerId)).toContain(accountId);
    });

    it('stops at 24 people, newest order first', async () => {
        for (let count = 0; count <= MOST_PEOPLE; count += 1) {
            await makeOrder(shop.scope, {
                email: `druk-${count}@example.test`,
                lastName: 'Drukte',
                placedAt: new Date(Date.UTC(2027, 1, 1, 12, count)),
            });
        }
        const people = await findPeople(shop.scope, 'drukte');
        expect(people).toHaveLength(MOST_PEOPLE);
        expect(people[0]?.contact.email).toBe(
            `druk-${MOST_PEOPLE}@example.test`,
        );
    });
});
