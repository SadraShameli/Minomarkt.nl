import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import {
    PointsCause,
    type PointsService,
} from '@minomarkt/medusa/src/modules/points/service';
import { readPerson } from '@minomarkt/medusa/src/workflows/customers/read/person';
import { readPersonOrders } from '@minomarkt/medusa/src/workflows/customers/read/person-orders';
import { readPointsHistory } from '@minomarkt/medusa/src/workflows/customers/read/points-history';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { ActorKind, BlockReason } from '@minomarkt/shared/values/people';
import { subDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { makeCustomer, makeOrder } from './invented-people.ts';

const EMAIL = 'sem@example.test';

let shop: StartedShop;
let points: PointsService;
let accountId: string;
let orderId: string;

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
    accountId = await makeCustomer(shop.scope, {
        email: EMAIL,
        first_name: 'Sem',
        last_name: 'Voorbeeld',
        phone: '+31612345678',
    });
    orderId = await makeOrder(shop.scope, {
        customerId: accountId,
        email: EMAIL,
        state: OrderState.Received,
    });
    const people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
    await people.createCustomerProfiles({
        confirmed_email: EMAIL,
        customer_id: accountId,
    });
    const { emailKey } = personKeys({ email: EMAIL });
    await people.createBlockedAddresses({
        email_key: emailKey ?? '',
        reason: BlockReason.Complaint,
        time: new Date('2027-01-05T10:00:00Z'),
    });
    const entry = {
        cause: PointsCause.Correction,
        customer_id: accountId,
        state: PointsState.Final,
    };
    await points.createPointsEntries([
        {
            ...entry,
            key: crypto.randomUUID(),
            kind: PointsKind.Manual,
            points: 30,
            reason: 'Verzonnen reden',
        },
        {
            ...entry,
            key: crypto.randomUUID(),
            kind: PointsKind.Reversed,
            points: -50,
        },
        {
            ...entry,
            key: crypto.randomUUID(),
            kind: PointsKind.Earned,
            order_id: orderId,
            points: 12,
            state: PointsState.Pending,
        },
        {
            ...entry,
            key: crypto.randomUUID(),
            kind: PointsKind.Redeemed,
            order_id: orderId,
            points: -5,
            state: PointsState.Held,
        },
        {
            ...entry,
            key: crypto.randomUUID(),
            kind: PointsKind.Earned,
            points: 99,
            state: PointsState.Void,
        },
    ]);
});

afterAll(() => shop.stop());

describe('readPerson', () => {
    it('shows an account with a negative balance', async () => {
        expect(await readPerson(shop.scope, accountId)).toMatchObject({
            blockedAddress: {
                at: '2027-01-05T10:00:00.000Z',
                reason: BlockReason.Complaint,
            },
            emailConfirmed: true,
            expiryIsUnknown: false,
            kind: ActorKind.Customer,
            orders: 1,
            pickedUpOrders: 0,
            points: { balance: -20, held: 5, nextExpiry: null, pending: 12 },
        });
    });

    it('opens the account from one of its orders', async () => {
        const { customerId } = await readPerson(shop.scope, orderId);
        expect(customerId).toBe(accountId);
    });

    it.each([
        ['an address', { email: 'gast@example.test' }],
        ['only a phone number', { phone: '+31600000021' }],
    ])('opens a guest with %s from any order', async (_, contact) => {
        const first = await makeOrder(shop.scope, {
            ...contact,
            placedAt: subDays(new Date(), 1),
        });
        const second = await makeOrder(shop.scope, contact);
        const person = await readPerson(shop.scope, second);
        expect(person).toMatchObject({
            guestKey: first,
            kind: ActorKind.Guest,
            orders: 2,
            points: { balance: 0, held: 0, nextExpiry: null, pending: 0 },
            signInWays: [],
        });
        const { orders, total } = await readPersonOrders(shop.scope, first);
        expect(orders.map(({ id }) => id)).toEqual([second, first]);
        expect(total).toBe(2);
    });

    it('refuses an unknown person', async () => {
        const problem = await readPerson(shop.scope, 'cus_unknown').then(
            () => null,
            readProblem,
        );
        expect(problem?.code).toBe(ProblemCode.NotFound);
    });
});

describe('readPointsHistory', () => {
    it('shows every entry that counts, and what waits', async () => {
        const { entries, total, waiting } = await readPointsHistory(
            shop.scope,
            accountId,
        );
        expect(total).toBe(4);
        expect(
            entries
                .map((entry) => entry.points)
                .toSorted((one, other) => one - other),
        ).toEqual([-50, -5, 12, 30]);
        expect(waiting.map((entry) => entry.order?.id)).toEqual([
            orderId,
            orderId,
        ]);
    });
});
