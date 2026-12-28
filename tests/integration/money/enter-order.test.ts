import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { changeContact } from '@minomarkt/medusa/src/workflows/orders/change-contact';
import {
    enterOrder,
    previewEnteredOrder,
} from '@minomarkt/medusa/src/workflows/orders/enter-order';
import { sendLostPaymentLinks } from '@minomarkt/medusa/src/workflows/orders/lost-payment-links';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { EnterOrderInput } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PickupTimeState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    askedBy,
    inventDish,
    inventStaff,
    problemOf,
} from './invented-order.ts';
import { fillTime, nextTime } from './ordering.ts';

const CONTACT = {
    firstName: 'Piet',
    lastName: 'Verzonnen',
    phone: '0612345678',
    email: 'piet@example.test',
};

let shop: StartedShop;
let orders: OrdersService;
let owner: Actor;
let dishId: string;

async function wantedOrder(
    changes: Partial<EnterOrderInput> = {},
): Promise<EnterOrderInput> {
    const order = {
        ...askedBy(owner),
        customerId: null,
        contact: CONTACT,
        note: 'Zonder ui',
        dishes: [{ dishId, pieces: 2, choices: [] }],
        packages: [],
        pickup: nextTime(),
        overTheLimit: false,
        way: WayToPay.Cash,
        method: null,
        couponCode: null,
        points: 0,
        ...changes,
    };
    const { amounts } = await previewEnteredOrder(shop.scope, order);
    return { ...order, expectedTotalCents: amounts.total.netCents };
}

async function countCarts(): Promise<number> {
    const [, count] = await shop.scope
        .resolve(Modules.CART)
        .listAndCountCarts({}, { take: 1 });
    return count;
}

async function recordOf(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    return record;
}

function logOf(orderId: string, action: StaffAction) {
    return shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs(
            { action, subject: orderId },
            { order: { time: 'ASC' } },
        );
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    owner = await inventStaff(shop.scope, Role.Owner);
    dishId = (await inventDish(shop.scope)).productId;
});

afterAll(() => shop.stop());

describe('entering an order', () => {
    it('shows the amounts first and keeps nothing', async () => {
        const carts = await countCarts();
        const chosen = nextTime();
        await fillTime(shop.scope, chosen);
        const { lines, pickupState } = await previewEnteredOrder(
            shop.scope,
            await wantedOrder({ pickup: chosen }),
        );
        expect(lines).toMatchObject([{ name: 'Soep', pieces: 2 }]);
        expect(pickupState).toBe(PickupTimeState.Full);
        expect(await countCarts()).toBe(carts);
    });

    it('tells a closed day from a time that is not there', async () => {
        const atNight = { ...nextTime(), start: '03:00', end: '03:15' };
        expect(await problemOf(wantedOrder({ pickup: atNight }))).toMatchObject(
            { code: ProblemCode.TimeNotOffered, values: atNight },
        );
        const day = addDays(dayOf(new Date()), 9);
        await shop.scope
            .resolve<PickupService>(PICKUP_MODULE)
            .createPickupDays({ day, closed: true });
        const chosen = { day, start: '12:00', end: '12:15' };
        expect(await problemOf(wantedOrder({ pickup: chosen }))).toMatchObject({
            code: ProblemCode.DayClosed,
            values: { day },
        });
    });

    it('makes one order with one confirmation, and logs it', async () => {
        const input = await wantedOrder();
        const [first, second] = await Promise.all([
            enterOrder(shop.scope, input),
            enterOrder(shop.scope, input),
        ]);
        expect(second).toEqual(first);
        expect(await recordOf(first.orderId)).toMatchObject({
            channel: Channel.Dashboard,
            state: OrderState.Received,
        });
        expect(
            (await logOf(first.orderId, StaffAction.OrderEnter)).map(
                ({ result }) => result,
            ),
        ).toEqual([ActionResult.Done]);
    });

    it('sends one link, also when Mollie gives no answer', async () => {
        const input = await wantedOrder({ way: WayToPay.Online });
        const { orderId, payAddress } = await enterOrder(shop.scope, input);
        await enterOrder(shop.scope, input);
        expect(payAddress).toBeNull();
        expect((await recordOf(orderId))?.state).toBe(
            OrderState.WaitingForPayment,
        );
        const links = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({ kind: 'payment_link' });
        expect(links).toHaveLength(1);
    });

    it('finds a link that was never queued', async () => {
        const { orderId } = await enterOrder(
            shop.scope,
            await wantedOrder({ way: WayToPay.Online }),
        );
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const linksOf = () =>
            system.listMessages({
                kind: MessageKind.PaymentLink,
                subject: `order:${orderId}`,
            });
        await system.deleteMessages((await linksOf()).map(({ id }) => id));
        const record = await recordOf(orderId);
        const before = subMinutes(new Date(), 10);
        await orders.updateOrderRecords({
            id: record?.id ?? '',
            placed_at: before,
        });
        await shop.scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)('order_record')
            .where({ order_id: orderId })
            .update({ created_at: before });
        await sendLostPaymentLinks(shop.scope);
        expect(await linksOf()).toHaveLength(1);
        await sendLostPaymentLinks(shop.scope);
        expect(await linksOf()).toHaveLength(1);
    });

    it('removes the cart after a refusal, and can be tried again', async () => {
        const input = await wantedOrder();
        const carts = await countCarts();
        const lower = { ...input, expectedTotalCents: 1 };
        expect((await problemOf(enterOrder(shop.scope, lower)))?.code).toBe(
            ProblemCode.TotalChanged,
        );
        expect(await countCarts()).toBe(carts);
        expect((await enterOrder(shop.scope, input)).orderId).not.toBe('');
    });

    it('goes over the limit only after the second yes', async () => {
        const chosen = nextTime();
        await fillTime(shop.scope, chosen);
        const input = await wantedOrder({ pickup: chosen });
        expect((await problemOf(enterOrder(shop.scope, input)))?.code).toBe(
            ProblemCode.TimeFull,
        );
        const { orderId } = await enterOrder(shop.scope, {
            ...input,
            overTheLimit: true,
        });
        expect((await recordOf(orderId))?.state).toBe(OrderState.Received);
    });

    it('is only for the owner', async () => {
        const input = await wantedOrder();
        const staff = await inventStaff(shop.scope, Role.Staff);
        expect(
            (
                await problemOf(
                    enterOrder(shop.scope, { ...input, actor: staff }),
                )
            )?.code,
        ).toBe(ProblemCode.NotAllowed);
    });
});

describe('changing contact details', () => {
    const contact = {
        firstName: 'Bep',
        lastName: '',
        phone: '0600000021',
        email: null,
    };

    it('follows on the order and names only the fields', async () => {
        const { orderId } = await enterOrder(shop.scope, await wantedOrder());
        const before = await recordOf(orderId);
        const change = { ...askedBy(owner), contact, orderId };
        expect(await changeContact(shop.scope, change)).toEqual([
            'firstName',
            'lastName',
            'phone',
            'email',
        ]);
        const order = await shop.scope
            .resolve(Modules.ORDER)
            .retrieveOrder(orderId, { relations: ['shipping_address'] });
        expect(order.email).toBeNull();
        expect(order.shipping_address).toMatchObject({
            first_name: 'Bep',
            phone: '0600000021',
            country_code: 'nl',
        });
        const after = await recordOf(orderId);
        expect(after?.email_key).toBeNull();
        expect(after?.phone_key).not.toBe(before?.phone_key);
        const [log] = await logOf(orderId, StaffAction.OrderChange);
        expect(JSON.stringify(log)).not.toContain('Bep');
    });

    it('takes the used coupon along to the new person', async () => {
        const { orderId } = await enterOrder(shop.scope, await wantedOrder());
        const coupons = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
        const before = await recordOf(orderId);
        const use = await coupons.createCouponUses({
            email_key: before?.email_key ?? null,
            order_id: orderId,
            phone_key: before?.phone_key ?? null,
            promotion_id: 'promo_invented',
        });
        await changeContact(shop.scope, {
            ...askedBy(owner),
            contact,
            orderId,
        });
        const after = await recordOf(orderId);
        expect(after?.phone_key).not.toBe(before?.phone_key);
        expect(await coupons.retrieveCouponUse(use.id)).toMatchObject({
            email_key: null,
            phone_key: after?.phone_key,
        });
    });

    it('refuses a number that cannot be right', async () => {
        const { orderId } = await enterOrder(shop.scope, await wantedOrder());
        const wrong = { ...contact, phone: '12' };
        const change = { ...askedBy(owner), contact: wrong, orderId };
        expect((await problemOf(changeContact(shop.scope, change)))?.code).toBe(
            ProblemCode.InvalidPhone,
        );
    });
});
