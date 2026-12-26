import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import {
    AmountPart,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel, LinkKind } from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { makeAccountFromOrder } from '../../../apps/medusa/src/workflows/account/make-account-from-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress } from './accounts.ts';

let shop: StartedShop;
let accounts: ReturnType<typeof accountsOf>;
let orders: OrdersService;
let email: string;
let lastNumber = 600_000;

async function makeOrder(wantsAccount = true, address = email) {
    const guest = { email: address, has_account: false };
    const [known] = await accounts.customers.listCustomers(guest);
    const { id: guestId } =
        known ?? (await accounts.customers.createCustomers(guest));
    const { id, items } = await shop.scope
        .resolve(Modules.ORDER)
        .createOrders({
            currency_code: 'eur',
            customer_id: guestId,
            email: address,
            items: [{ quantity: 1, title: 'Soep', unit_price: 12 }],
            shipping_address: {
                country_code: 'nl',
                first_name: 'Noor',
                last_name: 'Voorbeeld',
                phone: '0612345678',
            },
        });
    lastNumber += 1;
    await orders.createOrderRecords({
        access_key: randomUUID(),
        channel: Channel.Site,
        email_key: personKeys({ email: address }).emailKey ?? null,
        order_id: id,
        placed_at: new Date(),
        received_at: new Date(),
        state: OrderState.Received,
        visible_number: lastNumber,
        wants_account: wantsAccount,
        way_to_pay: WayToPay.Cash,
    });
    await orders.createOrderLineAmounts({
        amount: 1,
        coupon_cents: 0,
        gross_cents: 1200,
        line_item_id: items?.[0]?.id ?? '',
        name: 'Soep',
        net_cents: 1200,
        order_id: id,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        vat_cents: 0,
        vat_rate: 900,
    });
    return id;
}

async function ownerOf(orderId: string) {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { select: ['id', 'customer_id'] });
    return order.customer_id;
}

async function hasMark(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    return record?.wants_account;
}

function make(orderId: string) {
    return makeAccountFromOrder(shop.scope, orderId);
}

beforeAll(async () => {
    shop = await startShop();
    accounts = accountsOf(shop);
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
});

afterAll(async () => {
    await shop?.stop();
});

beforeEach(() => {
    email = newAddress();
});

describe('an order that asked for an account', () => {
    it('gets one, with its order, points and one mail', async () => {
        const orderId = await makeOrder();
        expect(await make(orderId)).toBe('made');
        const [customer] = await accounts.accountsWith(email);
        const id = customer?.id ?? '';
        expect(customer).toMatchObject({
            first_name: 'Noor',
            last_name: 'Voorbeeld',
            phone: '0612345678',
        });
        expect(await ownerOf(orderId)).toBe(id);
        expect((await accounts.profileOf(id))?.confirmed_email).toBeNull();
        expect(
            await shop.scope
                .resolve<PointsService>(POINTS_MODULE)
                .readBalance(id),
        ).toMatchObject({ pending: 12 });
        const kinds = await accounts.kindsAbout(id);
        expect(kinds).toEqual(
            expect.arrayContaining(['account_new', 'sign_in_link_checkout']),
        );
        expect(kinds).not.toContain('account_created');
        const links = await accounts.people.listOneTimeLinks({
            kind: LinkKind.SignIn,
            subject: id,
        });
        expect(links).toHaveLength(1);
    });

    it('gets one for the same event twice', async () => {
        const orderId = await makeOrder();
        const answers = await Promise.all([make(orderId), make(orderId)]);
        expect(answers.toSorted()).toEqual(['made', 'not_needed']);
        expect(await accounts.accountsWith(email)).toHaveLength(1);
    });

    it('gets one together with another order of the address', async () => {
        const ids = [await makeOrder(), await makeOrder()];
        const answers = await Promise.all(ids.map(make));
        expect(answers.toSorted()).toEqual(['made', 'not_needed']);
        expect(await accounts.accountsWith(email)).toHaveLength(1);
        expect(await Promise.all(ids.map(hasMark))).toEqual([false, false]);
    });

    it('stays a guest order when the address has an account', async () => {
        const id = await accounts.makeAccount(email);
        const orderId = await makeOrder();
        expect(await make(orderId)).toBe('not_needed');
        expect(await ownerOf(orderId)).not.toBe(id);
        expect(await hasMark(orderId)).toBe(false);
        expect(await accounts.kindsAbout(id)).toEqual([]);
    });

    it('loses its mark when the address is too long', async () => {
        const long = `${'n'.repeat(60)}@${'v'.repeat(50)}.example.test`;
        const orderId = await makeOrder(true, long);
        expect(await make(orderId)).toBe('not_needed');
        expect(await hasMark(orderId)).toBe(false);
        expect(await accounts.accountsWith(long)).toEqual([]);
    });
});

describe('an order without the mark', () => {
    it('starts nothing', async () => {
        const orderId = await makeOrder(false);
        expect(await make(orderId)).toBe('not_needed');
        expect(await accounts.accountsWith(email)).toEqual([]);
    });
});
