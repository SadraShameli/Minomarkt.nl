import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    AmountPart,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActorKind,
    Channel,
    Role,
} from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../../apps/medusa/src/modules/people/index.ts';
import type { PeopleService } from '../../../apps/medusa/src/modules/people/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import {
    claimOrder,
    claimOrders,
    readOrdersToClaim,
    readPointsOfClaim,
} from '../../../apps/medusa/src/workflows/account/claim-orders.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let email: string;
let customerId: string;
let lastNumber = 700_000;

function customers() {
    return shop.scope.resolve(Modules.CUSTOMER);
}

function people(): PeopleService {
    return shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function makeAccount(address: string): Promise<string> {
    const { id } = await customers().createCustomers({
        email: address,
        first_name: 'Noor',
        has_account: true,
    });
    return id;
}

async function makeOrder(
    owner: string,
    address: string,
    state: OrderState,
    cents: number,
): Promise<string> {
    const { id, items } = await shop.scope
        .resolve(Modules.ORDER)
        .createOrders({
            currency_code: 'eur',
            customer_id: owner,
            email: address,
            items: [{ quantity: 1, title: 'Soep', unit_price: cents / 100 }],
        });
    lastNumber += 1;
    const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    await orders.createOrderRecords({
        access_key: randomUUID(),
        channel: Channel.Site,
        email_key: personKeys({ email: address }).emailKey ?? null,
        order_id: id,
        placed_at: new Date(),
        state,
        visible_number: lastNumber,
        way_to_pay: WayToPay.Cash,
    });
    await orders.createOrderLineAmounts({
        amount: 1,
        coupon_cents: 0,
        gross_cents: cents,
        line_item_id: items?.[0]?.id ?? '',
        name: 'Soep',
        net_cents: cents,
        order_id: id,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        vat_cents: 0,
        vat_rate: 900,
    });
    return id;
}

async function makeGuestOrder(
    state: OrderState,
    cents = 1200,
    address = email,
): Promise<string> {
    const guest = { email: address, has_account: false };
    const [known] = await customers().listCustomers(guest);
    const { id } = known ?? (await customers().createCustomers(guest));
    return makeOrder(id, address, state, cents);
}

async function ownerOf(orderId: string): Promise<string | undefined> {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { select: ['id', 'customer_id'] });
    return order.customer_id;
}

function confirm(address = email) {
    return people().changeProfile(customerId, { confirmed_email: address });
}

function claim(key: string = randomUUID()) {
    return claimOrders(shop.scope, { customerId, key });
}

function balance() {
    return shop.scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
}

function logRows() {
    return shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs({ action: 'customer.claim', subject: customerId });
}

async function problemOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (reason: unknown) => reason,
    );
    return readProblem(error)?.code;
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop?.stop();
});

beforeEach(async () => {
    email = `noor-${randomUUID()}@example.test`;
    customerId = await makeAccount(email);
});

describe('earlier orders of a guest', () => {
    it('come with their points, final and pending', async () => {
        await confirm();
        const orders = [
            await makeGuestOrder(OrderState.PickedUp),
            await makeGuestOrder(OrderState.Received, 800),
            await makeGuestOrder(OrderState.Cancelled),
        ];
        expect(await claim()).toEqual({
            linkSent: false,
            orders: 3,
            pendingPoints: 8,
            points: 12,
        });
        expect(await Promise.all(orders.map(ownerOf))).toEqual(
            Array(3).fill(customerId),
        );
        expect(await balance()).toMatchObject({ balance: 12, pending: 8 });
        expect(await logRows()).toEqual([]);
    });

    it('are added once by two devices at the same moment', async () => {
        await confirm();
        await makeGuestOrder(OrderState.PickedUp);
        await makeGuestOrder(OrderState.PickedUp);
        const answers = await Promise.all([claim(), claim()]);
        const orders = answers.map((one) => (one.linkSent ? 0 : one.orders));
        expect(orders.toSorted()).toEqual([0, 2]);
        expect(await balance()).toMatchObject({ balance: 24 });
    });

    it('give the same answer to the same key', async () => {
        await confirm();
        await makeGuestOrder(OrderState.PickedUp);
        const key = randomUUID();
        const first = await claim(key);
        expect(first).toMatchObject({ orders: 1 });
        expect(await claim(key)).toEqual(first);
    });

    it('stay with another account', async () => {
        await confirm();
        const other = await makeAccount(`other-${email}`);
        const orderId = await makeOrder(
            other,
            email,
            OrderState.PickedUp,
            1200,
        );
        expect(await readOrdersToClaim(shop.scope, email)).toEqual([]);
        expect(await claim()).toMatchObject({ orders: 0, points: 0 });
        expect(await ownerOf(orderId)).toBe(other);
    });

    it.each([null, 'old@example.test'])(
        'wait for a link while the confirmed address is %s',
        async (confirmed) => {
            await people().changeProfile(customerId, {
                confirmed_email: confirmed,
            });
            const orderId = await makeGuestOrder(OrderState.PickedUp);
            expect(await claim()).toEqual({ linkSent: true });
            expect(await ownerOf(orderId)).not.toBe(customerId);
            const [link] = await people().listOneTimeLinks({
                subject: customerId,
            });
            expect(link).toMatchObject({
                kind: 'claim_orders',
                target: email,
                used_at: null,
            });
            const messages = await shop.scope
                .resolve<SystemService>(SYSTEM_MODULE)
                .listMessages({
                    key: `account:${MessageKind.EmailConfirm}:${link?.id}`,
                });
            expect(messages).toHaveLength(1);
        },
    );
});

describe('one order, added by the owner', () => {
    const start = (orderId: string, role: Role = Role.Owner) =>
        claimOrder(shop.scope).run({
            input: {
                actor: {
                    kind: ActorKind.Staff,
                    name: 'Invented Person',
                    role,
                    staffId: 'staff_invented',
                },
                channel: Channel.Dashboard,
                customerId,
                emailKey: null,
                key: randomUUID(),
                orderId,
            },
        });

    it('may have another address, and is only looked at first', async () => {
        const orderId = await makeGuestOrder(
            OrderState.PickedUp,
            1200,
            `work-${email}`,
        );
        const asked = { customerId, emailKey: null, orderId };
        expect(await readPointsOfClaim(shop.scope, asked)).toEqual({
            pendingPoints: 0,
            points: 12,
        });
        expect(await ownerOf(orderId)).not.toBe(customerId);
        expect(await balance()).toMatchObject({ balance: 0 });

        const { result } = await start(orderId);
        expect(result.added).toEqual({ pendingPoints: 0, points: 12 });
        expect(await ownerOf(orderId)).toBe(customerId);

        const again = await start(orderId);
        expect(again.result.added).toBeUndefined();
        expect(await balance()).toMatchObject({ balance: 12 });
        expect(await logRows()).toEqual([
            expect.objectContaining({
                details: { orders: [orderId], points: 12 },
                person: 'staff_invented',
                result: 'done',
            }),
        ]);
    });

    it('is refused for staff who are not the owner', async () => {
        const orderId = await makeGuestOrder(OrderState.PickedUp);
        expect(await problemOf(start(orderId, Role.Staff))).toBe(
            ProblemCode.NotAllowed,
        );
        expect(await ownerOf(orderId)).not.toBe(customerId);
    });

    it('is refused when it is of another account', async () => {
        const other = await makeAccount(`other-${email}`);
        const orderId = await makeOrder(
            other,
            email,
            OrderState.PickedUp,
            1200,
        );
        expect(await problemOf(start(orderId))).toBe(
            ProblemCode.NotPossibleNow,
        );
        expect(await ownerOf(orderId)).toBe(other);
    });

    it('is refused when it does not exist', async () => {
        expect(await problemOf(start('order_invented'))).toBe(
            ProblemCode.NotFound,
        );
    });
});
