import { Modules } from '@medusajs/framework/utils';
import brevo, { pickupSubject } from '@minomarkt/medusa/src/integrations/brevo';
import {
    readOutsideCopy,
    sendOutsideCopy,
} from '@minomarkt/medusa/src/lib/outside-copy';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { setNewsletter } from '@minomarkt/medusa/src/workflows/newsletter/set-newsletter';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import {
    type PretendOutside,
    startOutside,
} from '@minomarkt/tests/fakes/outside/server';
import { outsideSettings } from '@minomarkt/tests/fakes/outside/settings';
import { subDays, subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

let outside: PretendOutside;
let shop: StartedShop;
let number = 0;

async function addCustomer(
    email: string,
    {
        consentAt = new Date(),
        hasAccount = true,
    }: {
        readonly consentAt?: Date | null;
        readonly hasAccount?: boolean;
    } = {},
): Promise<string> {
    const { id } = await shop.scope.resolve(Modules.CUSTOMER).createCustomers({
        email,
        first_name: 'Noor',
        has_account: hasAccount,
    });
    await shop.scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .createCustomerProfiles({
            customer_id: id,
            newsletter_consent: true,
            newsletter_consent_at: consentAt,
        });
    return id;
}

async function addOrder(
    customerId: string,
    {
        minutesAgo = 0,
        state = OrderState.PickedUp,
    }: { readonly minutesAgo?: number; readonly state?: OrderState } = {},
): Promise<string> {
    number += 1;
    const { id } = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        customer_id: customerId,
        items: [{ quantity: 1, title: 'Verzonnen gerecht', unit_price: 10 }],
    });
    await shop.scope.resolve<OrdersService>(ORDERS_MODULE).createOrderRecords({
        access_key: `invented-pickup-${number}`,
        channel: Channel.Site,
        order_id: id,
        picked_up_at:
            state === OrderState.PickedUp
                ? subMinutes(new Date(), minutesAgo)
                : null,
        placed_at: new Date('2027-01-08T23:30:00Z'),
        state,
        visible_number: 90_000 + number,
        way_to_pay: WayToPay.Cash,
    });
    return id;
}

function send(orderId: string) {
    return sendOutsideCopy(shop.scope, brevo, pickupSubject(orderId));
}

function rowOf(orderId: string) {
    return readOutsideCopy(shop.scope, {
        service: OutsideCopyService.Brevo,
        subject: pickupSubject(orderId),
    });
}

function updatesOf(email: string): unknown[] {
    return outside.brevoCalls
        .filter(
            ({ method, path }) =>
                method === 'PUT' && path === `contacts/${email}`,
        )
        .map(({ body }) => body);
}

async function whileNewsletterIsOff(work: () => Promise<void>): Promise<void> {
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    const { id } = await system.createSettings({
        content: { enabled: false },
        group: SettingGroup.Newsletter,
    });
    forgetSettings(SettingGroup.Newsletter);
    try {
        await work();
    } finally {
        await system.deleteSettings(id);
        forgetSettings(SettingGroup.Newsletter);
    }
}

beforeAll(async () => {
    outside = startOutside({ port: 0, redisAddress: '' });
    shop = await startShop({ settings: outsideSettings(outside.address) });
});

afterAll(async () => {
    try {
        await shop.stop();
    } finally {
        await outside.stop();
    }
});

describe('Brevo after a pickup', () => {
    it('gets the three values once for one pickup', async () => {
        const customerId = await addCustomer('Afhaler@example.test');
        const orderId = await addOrder(customerId);
        await addOrder(customerId, { state: OrderState.Ready });
        await send(orderId);
        await send(orderId);
        expect(updatesOf('afhaler@example.test')).toEqual([
            {
                attributes: {
                    FIRSTNAME: 'Noor',
                    LAST_ORDER_AT: '2027-01-09',
                    ORDER_COUNT: 1,
                },
            },
        ]);
        expect((await rowOf(orderId))?.sent_at).toBeInstanceOf(Date);
    });

    it('gets one call for several orders handed over at once', async () => {
        const customerId = await addCustomer('samen@example.test');
        const orders = [
            await addOrder(customerId, { minutesAgo: 2 }),
            await addOrder(customerId, { minutesAgo: 1 }),
            await addOrder(customerId),
        ];
        await Promise.all(orders.map(send));
        expect(updatesOf('samen@example.test')).toEqual([
            {
                attributes: expect.objectContaining({
                    ORDER_COUNT: 3,
                }) as unknown,
            },
        ]);
    });

    it.each([
        ['a guest', { hasAccount: false }],
        ['a customer without a moment of consent', { consentAt: null }],
    ])('hears nothing about %s', async (name, options) => {
        const email = `${name.replaceAll(' ', '-')}@example.test`;
        const customerId = await addCustomer(email, options);
        const orderId = await addOrder(customerId);
        expect(await send(orderId)).toBe('done');
        expect(updatesOf(email)).toEqual([]);
        expect(await rowOf(orderId)).toBeNull();
    });

    it('hears nothing while the newsletter is off', async () => {
        const customerId = await addCustomer('uit@example.test');
        const orderId = await addOrder(customerId, { minutesAgo: 20 });
        await whileNewsletterIsOff(async () => {
            expect(await send(orderId)).toBe('done');
            expect(
                await brevo.findMissing?.(subDays(new Date(), 3), shop.scope),
            ).toEqual([]);
        });
        expect(updatesOf('uit@example.test')).toEqual([]);
    });

    it('takes somebody off the list before anything else', async () => {
        const customerId = await addCustomer('stopt@example.test');
        const orderId = await addOrder(customerId);
        await setNewsletter(shop.scope).run({
            input: { customerId, language: 'nl', on: false },
        });
        await send(orderId);
        expect(outside.brevoCalls).toContainEqual({
            body: { emails: ['stopt@example.test'] },
            method: 'POST',
            path: 'contacts/lists/1/contacts/remove',
        });
        expect(updatesOf('stopt@example.test')).toEqual([]);
    });

    it('is asked again after a fault', async () => {
        const orderId = await addOrder(
            await addCustomer('silent+afhaler@example.test'),
        );
        expect(await send(orderId)).toBe('waiting');
        expect((await rowOf(orderId))?.next_attempt_at).toBeInstanceOf(Date);
    });

    it('names a pickup of which the event was lost', async () => {
        const customerId = await addCustomer('kwijt@example.test');
        const lost = await addOrder(customerId, { minutesAgo: 20 });
        const fresh = await addOrder(customerId, { minutesAgo: 1 });
        const missing = await brevo.findMissing?.(
            subDays(new Date(), 3),
            shop.scope,
        );
        expect(missing).toContain(pickupSubject(lost));
        expect(missing).not.toContain(pickupSubject(fresh));
    });
});
