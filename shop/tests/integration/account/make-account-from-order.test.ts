import { randomUUID } from 'node:crypto';

import { Modules } from '@medusajs/framework/utils';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Channel, LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { makeForgottenAccounts } from '../../../apps/medusa/src/jobs/order-accounts.ts';
import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { giveAskedAccount } from '../../../apps/medusa/src/workflows/account/make-account-from-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import { accountsOf, newAddress } from './accounts.ts';

interface AskedOrder {
    readonly address?: string;
    readonly minutesAgo?: number;
    readonly state?: OrderState;
    readonly wantsAccount?: boolean;
}

let shop: StartedShop;
let email: string;
let lastNumber = 730_000;

function orders(): OrdersService {
    return shop.scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function makeOrder({
    address = email,
    minutesAgo = 0,
    state = OrderState.Received,
    wantsAccount = true,
}: AskedOrder = {}): Promise<string> {
    const { customers } = accountsOf(shop);
    const guest = { email: address, has_account: false };
    const [known] = await customers.listCustomers(guest);
    const { id: customer_id } =
        known ?? (await customers.createCustomers(guest));
    const { id } = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        customer_id,
        email: address,
        items: [{ quantity: 1, title: 'Soep', unit_price: 12 }],
        shipping_address: {
            first_name: 'Noor',
            last_name: 'Voorbeeld',
            phone: '+31200001234',
        },
    });
    lastNumber += 1;
    await orders().createOrderRecords({
        access_key: randomUUID(),
        channel: Channel.Site,
        email_key: personKeys({ email: address }).emailKey ?? null,
        order_id: id,
        placed_at: new Date(),
        received_at:
            state === OrderState.WaitingForPayment
                ? null
                : subMinutes(new Date(), minutesAgo),
        state,
        visible_number: lastNumber,
        wants_account: wantsAccount,
        way_to_pay: WayToPay.Cash,
    });
    return id;
}

async function ownerOf(orderId: string): Promise<string | undefined> {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { select: ['id', 'customer_id'] });
    return order.customer_id;
}

async function hasMark(orderId: string): Promise<boolean | undefined> {
    const [record] = await orders().listOrderRecords({ order_id: orderId });
    return record?.wants_account;
}

function give(orderId: string): Promise<boolean> {
    return giveAskedAccount(shop.scope, orderId);
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop?.stop();
});

beforeEach(() => {
    email = newAddress();
});

describe('an order that asked for an account', () => {
    it('gets one with its name, phone and a link', async () => {
        const { accountsWith, kindsAbout, people, profileOf } =
            accountsOf(shop);
        const orderId = await makeOrder();
        expect(await give(orderId)).toBe(true);
        const [account] = await accountsWith(email);
        expect(account).toMatchObject({
            first_name: 'Noor',
            last_name: 'Voorbeeld',
            phone: '+31200001234',
        });
        const customerId = account?.id ?? '';
        expect(await ownerOf(orderId)).toBe(customerId);
        expect(await hasMark(orderId)).toBe(false);
        expect((await profileOf(customerId))?.confirmed_email).toBeNull();
        const kinds = await kindsAbout(customerId);
        expect(kinds).toContain(MessageKind.SignInLinkCheckout);
        expect(kinds).not.toContain(MessageKind.AccountCreated);
        expect(
            await people.listOneTimeLinks({
                kind: LinkKind.SignIn,
                subject: customerId,
            }),
        ).toHaveLength(1);
    });

    it('gets one without a mail or a link when that mail is off', async () => {
        const { accountsWith, kindsAbout, people } = accountsOf(shop);
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const { id } = await system.createSettings({
            content: { kinds: { [MessageKind.SignInLinkCheckout]: false } },
            group: SettingGroup.Messages,
        });
        forgetSettings(SettingGroup.Messages);
        try {
            const orderId = await makeOrder();
            expect(await give(orderId)).toBe(true);
            const [account] = await accountsWith(email);
            const customerId = account?.id ?? '';
            expect(await ownerOf(orderId)).toBe(customerId);
            expect(await hasMark(orderId)).toBe(false);
            expect(await kindsAbout(customerId)).not.toContain(
                MessageKind.SignInLinkCheckout,
            );
            expect(
                await people.listOneTimeLinks({ subject: customerId }),
            ).toEqual([]);
        } finally {
            await system.deleteSettings(id);
            forgetSettings(SettingGroup.Messages);
        }
    });

    it.each([
        ['has no mark', { wantsAccount: false }],
        ['is not received', { state: OrderState.WaitingForPayment }],
        ['ended by a cancel', { state: OrderState.Cancelled }],
        ['is being cancelled', { state: OrderState.CancelRequested }],
    ])('starts nothing when it %s', async (_situation, asked) => {
        const orderId = await makeOrder(asked);
        expect(await give(orderId)).toBe(false);
        expect(await accountsOf(shop).accountsWith(email)).toEqual([]);
    });

    it('stays a guest order when the address has an account', async () => {
        const { kindsAbout, makeAccount } = accountsOf(shop);
        const customerId = await makeAccount(email);
        const orderId = await makeOrder();
        expect(await give(orderId)).toBe(false);
        expect(await ownerOf(orderId)).not.toBe(customerId);
        expect(await hasMark(orderId)).toBe(false);
        expect(await kindsAbout(customerId)).toEqual([]);
    });

    it('only loses its mark when the address is too long', async () => {
        const address = `${'n'.repeat(100)}@example.test`;
        const orderId = await makeOrder({ address });
        expect(await give(orderId)).toBe(false);
        expect(await hasMark(orderId)).toBe(false);
        expect(await accountsOf(shop).accountsWith(address)).toEqual([]);
    });

    it('gives one account when the event comes twice', async () => {
        const orderId = await makeOrder();
        const answers = await Promise.all([give(orderId), give(orderId)]);
        expect(answers.toSorted()).toEqual([false, true]);
        expect(await accountsOf(shop).accountsWith(email)).toHaveLength(1);
    });

    it('gives one account for two orders of one address', async () => {
        const both = [await makeOrder(), await makeOrder()];
        const answers = await Promise.all(both.map(give));
        expect(answers.toSorted()).toEqual([false, true]);
        expect(await accountsOf(shop).accountsWith(email)).toHaveLength(1);
        expect(await Promise.all(both.map(hasMark))).toEqual([false, false]);
    });
});

describe('the job order-accounts', () => {
    it('finds an order whose event got lost, after ten minutes', async () => {
        const fresh = await makeOrder();
        const lost = await makeOrder({
            address: newAddress(),
            minutesAgo: 11,
        });
        await makeForgottenAccounts(shop.scope);
        expect(await hasMark(lost)).toBe(false);
        expect(await hasMark(fresh)).toBe(true);
    });
});
