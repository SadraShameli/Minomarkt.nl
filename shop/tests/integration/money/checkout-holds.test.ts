import { randomUUID } from 'node:crypto';

import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { completeCartWorkflow } from '@medusajs/medusa/core-flows';
import { addDays, addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartNotes } from '@minomarkt/shared/shapes/cart';
import {
    AmountPart,
    LatePayment,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { withOrderLock } from '../../../apps/medusa/src/lib/locks.ts';
import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { COUPONS_MODULE } from '../../../apps/medusa/src/modules/coupons/index.ts';
import type { CouponsService } from '../../../apps/medusa/src/modules/coupons/service.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { TimeRule } from '../../../apps/medusa/src/modules/pickup/times.ts';
import { POINTS_MODULE } from '../../../apps/medusa/src/modules/points/index.ts';
import type { PointsService } from '../../../apps/medusa/src/modules/points/service.ts';
import { readSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { NEW_NOTES } from '../../../apps/medusa/src/workflows/cart/read-cart.ts';
import { takeForCheckout } from '../../../apps/medusa/src/workflows/hooks/complete-cart.ts';
import {
    type HoldOwner,
    readHolds,
    takeAgain,
    type TakeAgainInput,
} from '../../../apps/medusa/src/workflows/payments/take-again.ts';
import { type StartedShop, startShop } from '../start.ts';

interface TryInput extends TakeAgainInput {
    readonly fails: boolean;
}

const POINTS = 100;
const POINTS_CENTS = 500;
const DISH_CENTS = 2500;

const inventedFault = createStep('invented-fault-after-taking', async () => {
    throw new Error('Invented fault');
});

const tryTakeAgain = createWorkflow(
    'try-take-again',
    (input: WorkflowData<TryInput>) => {
        const taken = withOrderLock(input.orderId, () => {
            const answer = takeAgain(input);
            when('fails', { input }, (given) => given.input.fails).then(() => {
                inventedFault();
            });
            return answer;
        });
        return new WorkflowResponse(taken);
    },
);

let shop: StartedShop;
let pickup: PickupService;
let coupons: CouponsService;
let points: PointsService;
let places: number;
let lastNumber = 800_000;
let daysOn = 0;

function nextTime() {
    daysOn += 1;
    return {
        day: addDays(dayOf(new Date()), (daysOn % 5) + 1),
        start: `${13 + (daysOn % 7)}:00`,
        end: `${13 + (daysOn % 7)}:15`,
    };
}

async function fill(chosen: ReturnType<typeof nextTime>): Promise<void> {
    for (let place = 0; place < places; place += 1) {
        await pickup.take(shop.scope, {
            pickup: await readSettings('pickup'),
            hours: await readSettings('hours'),
            owner: { cartId: `cart_${randomUUID()}` },
            wanted: { rule: TimeRule.Offered, chosen, onlyDay: null },
            holdUntil: null,
            mayGoOver: null,
        });
    }
}

async function newPromotion(timesInTotal: number | null = null) {
    const code = `V${randomUUID().slice(0, 8).toUpperCase()}`;
    const promotion = await shop.scope
        .resolve(Modules.PROMOTION)
        .createPromotions({
            code,
            type: 'standard',
            status: 'active',
            application_method: {
                type: 'fixed',
                target_type: 'items',
                allocation: 'across',
                value: 1,
                currency_code: 'eur',
            },
        });
    await coupons.createCouponRules({
        promotion_id: promotion.id,
        times_in_total: timesInTotal,
    });
    return { code, id: promotion.id };
}

async function newCustomer(balance: number): Promise<string> {
    const customer = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({
            email: `${randomUUID()}@example.test`,
            has_account: true,
        });
    await points.add(shop.scope, {
        customerId: customer.id,
        key: randomUUID(),
        points: balance,
        reason: 'Verzonnen',
        person: 'user_invented',
        orderId: null,
        expiresAt: null,
    });
    return customer.id;
}

async function newCart(
    promotionId: string,
    customerId: string,
    notes: Partial<CartNotes>,
    cents: number = DISH_CENTS,
): Promise<string> {
    const service = shop.scope.resolve(Modules.CART);
    const [store] = await shop.scope.resolve(Modules.STORE).listStores();
    const cart = await service.createCarts({
        currency_code: 'eur',
        region_id: store?.default_region_id ?? '',
        customer_id: customerId,
        email: 'anna@example.test',
        shipping_address: { country_code: 'nl', phone: '0612345678' },
        metadata: { shop: { ...NEW_NOTES, ...notes } },
    });
    const [item] = await service.addLineItems(cart.id, [
        {
            title: 'Verzonnen soep',
            product_id: `prod_${randomUUID()}`,
            variant_id: `variant_${randomUUID()}`,
            quantity: 1,
            unit_price: cents / 100,
            is_custom_price: true,
            is_tax_inclusive: true,
            requires_shipping: true,
            metadata: { choices: [], package: null, position: 0 },
        },
    ]);
    await service.setLineItemTaxLines(cart.id, [
        { item_id: item?.id ?? '', code: 'low', rate: 9 },
    ]);
    await shop.scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.CART]: { cart_id: cart.id },
        [Modules.PROMOTION]: { promotion_id: promotionId },
    });
    return cart.id;
}

async function newOrder(
    customerId: string,
    promotionId: string,
    chosen: ReturnType<typeof nextTime>,
): Promise<{ orderId: string; owner: HoldOwner }> {
    const order = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        customer_id: customerId,
        email: 'anna@example.test',
        items: [{ title: 'Verzonnen soep', quantity: 1, unit_price: 20 }],
    });
    const cartId = `cart_${randomUUID()}`;
    await shop.scope.resolve(ContainerRegistrationKeys.LINK).create([
        {
            [Modules.ORDER]: { order_id: order.id },
            [Modules.CART]: { cart_id: cartId },
        },
        {
            [Modules.ORDER]: { order_id: order.id },
            [Modules.PROMOTION]: { promotion_id: promotionId },
        },
    ]);
    const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    lastNumber += 1;
    await orders.createOrderRecords({
        order_id: order.id,
        state: OrderState.PaymentExpired,
        visible_number: lastNumber,
        access_key: randomUUID(),
        way_to_pay: WayToPay.Online,
        channel: Channel.Site,
        placed_at: new Date(),
    });
    await orders.createOrderLineAmounts({
        order_id: order.id,
        line_item_id: `ordli_${randomUUID()}`,
        amount: 1,
        name: 'Verzonnen soep',
        choices: null,
        vat_rate: 900,
        part: AmountPart.Goods,
        gross_cents: DISH_CENTS,
        package_cents: 0,
        coupon_cents: 0,
        points_cents: POINTS_CENTS,
        net_cents: DISH_CENTS - POINTS_CENTS,
        vat_cents: 165,
    });
    await pickup.take(shop.scope, {
        pickup: await readSettings('pickup'),
        hours: await readSettings('hours'),
        owner: { orderId: order.id },
        wanted: { rule: TimeRule.Offered, chosen, onlyDay: null },
        holdUntil: null,
        mayGoOver: null,
    });
    await pickup.free(shop.scope, { orderId: order.id });
    return { orderId: order.id, owner: { cartId, orderId: order.id } };
}

function countsOf(holds: Awaited<ReturnType<typeof readHolds>>) {
    return [holds.places.length, holds.coupons.length, holds.points.length];
}

async function problemOf(work: Promise<unknown>) {
    try {
        await work;
    } catch (error) {
        return readProblem(error)?.code;
    }
    return undefined;
}

async function again(input: TryInput) {
    const { result } = await tryTakeAgain(shop.scope).run({ input });
    return result;
}

beforeAll(async () => {
    shop = await startShop();
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    coupons = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
    places = (await readSettings('pickup')).ordersPerSlot;
});

afterAll(() => shop.stop());

describe('taking everything in the checkout', () => {
    const wishes = () => ({
        pickup: nextTime(),
        pointsWanted: POINTS,
        discountOrder: ['points'],
    });

    it('holds place, coupon and points for five minutes, once', async () => {
        const { id } = await newPromotion();
        const cartId = await newCart(id, await newCustomer(POINTS), wishes());
        const owner: HoldOwner = { cartId, orderId: null };
        await takeForCheckout(shop.scope, { id: cartId });
        await takeForCheckout(shop.scope, { id: cartId });
        const holds = await readHolds(shop.scope, owner);
        expect(countsOf(holds)).toEqual([1, 1, 1]);
        expect(holds.points[0]?.points).toBe(-POINTS);
        for (const row of [
            ...holds.places,
            ...holds.coupons,
            ...holds.points,
        ]) {
            const end = new Date(row.hold_until ?? 0).getTime();
            expect(end).toBeGreaterThan(addMinutes(new Date(), 4).getTime());
            expect(end).toBeLessThanOrEqual(
                addMinutes(new Date(), 5).getTime(),
            );
        }
    });

    it('leaves nothing behind when the points are too few', async () => {
        const { id } = await newPromotion();
        const cartId = await newCart(
            id,
            await newCustomer(POINTS - 1),
            wishes(),
        );
        expect(
            await problemOf(takeForCheckout(shop.scope, { id: cartId })),
        ).toBe(ProblemCode.PointsTooFew);
        const holds = await readHolds(shop.scope, { cartId, orderId: null });
        expect(countsOf(holds)).toEqual([0, 0, 0]);
    });

    it('goes over the limit only for a person', async () => {
        const chosen = nextTime();
        await fill(chosen);
        const { id } = await newPromotion();
        const cartId = await newCart(id, await newCustomer(0), {
            pickup: chosen,
        });
        expect(
            await problemOf(takeForCheckout(shop.scope, { id: cartId })),
        ).toBe(ProblemCode.TimeFull);
        await takeForCheckout(shop.scope, {
            id: cartId,
            over_the_limit_by: 'staff_invented',
        });
        const { places: taken } = await readHolds(shop.scope, {
            cartId,
            orderId: null,
        });
        expect(taken).toMatchObject([
            { over_limit: true, person: 'staff_invented' },
        ]);
    });

    it('is undone when a later step of Medusa fails', async () => {
        const { id } = await newPromotion();
        const cartId = await newCart(
            id,
            await newCustomer(0),
            { pickup: nextTime() },
            0,
        );
        await expect(
            completeCartWorkflow(shop.scope).run({ input: { id: cartId } }),
        ).rejects.toThrow();
        const [booking] = await pickup.listPickupBookings({ cart_id: cartId });
        expect(booking?.state).toBe('freed');
        const holds = await readHolds(shop.scope, { cartId, orderId: null });
        expect(countsOf(holds)).toEqual([0, 0, 0]);
    });
});

describe('taking everything again for an order', () => {
    const input = (orderId: string, changes: Partial<TryInput> = {}) => ({
        orderId,
        holdUntil: addMinutes(new Date(), 15),
        mayGoOver: false,
        fails: false,
        ...changes,
    });

    it('takes everything once, also the second time', async () => {
        const { id } = await newPromotion();
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS),
            id,
            nextTime(),
        );
        await again(input(orderId));
        const first = await readHolds(shop.scope, owner);
        await again(input(orderId));
        const second = await readHolds(shop.scope, owner);
        expect(countsOf(first)).toEqual([1, 1, 1]);
        expect(second.places[0]?.id).toBe(first.places[0]?.id);
        expect(countsOf(second)).toEqual([1, 1, 1]);
        expect(second.points[0]?.points).toBe(-POINTS);
    });

    it('takes for good without an end', async () => {
        const { id } = await newPromotion();
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS),
            id,
            nextTime(),
        );
        await again(input(orderId));
        await again(input(orderId, { holdUntil: null }));
        const holds = await readHolds(shop.scope, owner);
        expect(
            [...holds.places, ...holds.coupons, ...holds.points].map(
                ({ hold_until }) => hold_until,
            ),
        ).toEqual([null, null, null]);
    });

    it('leaves nothing behind when it is refused', async () => {
        const { id } = await newPromotion(1);
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS),
            id,
            nextTime(),
        );
        await coupons.createCouponUses({
            promotion_id: id,
            order_id: `order_${randomUUID()}`,
        });
        expect(await problemOf(again(input(orderId)))).toBe(
            ProblemCode.CouponUsed,
        );
        expect(countsOf(await readHolds(shop.scope, owner))).toEqual([
            0, 0, 0,
        ]);
    });

    it('goes over every limit for a late payment and says so', async () => {
        const chosen = nextTime();
        const { id } = await newPromotion(1);
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS - 40),
            id,
            chosen,
        );
        await fill(chosen);
        await coupons.createCouponUses({
            promotion_id: id,
            order_id: `order_${randomUUID()}`,
        });
        expect(await problemOf(again(input(orderId)))).toBe(
            ProblemCode.TimeFull,
        );
        expect(await again(input(orderId, { mayGoOver: true }))).toMatchObject({
            late: LatePayment.Full,
            pointsShort: { needed: POINTS, available: POINTS - 40 },
        });
        expect(countsOf(await readHolds(shop.scope, owner))).toEqual([
            1, 1, 1,
        ]);
    });

    it('skips a coupon that was deleted, only for a late payment', async () => {
        const { id } = await newPromotion();
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS),
            id,
            nextTime(),
        );
        await coupons.deleteCouponRules({ promotion_id: id });
        expect(await problemOf(again(input(orderId)))).toBe(
            ProblemCode.CouponUnknown,
        );
        await again(input(orderId, { mayGoOver: true }));
        expect(countsOf(await readHolds(shop.scope, owner))).toEqual([
            1, 0, 1,
        ]);
    });

    it('gives back only what it took when a later step fails', async () => {
        const { id } = await newPromotion();
        const { orderId, owner } = await newOrder(
            await newCustomer(POINTS),
            id,
            nextTime(),
        );
        await expect(again(input(orderId, { fails: true }))).rejects.toThrow(
            'Invented fault',
        );
        expect(countsOf(await readHolds(shop.scope, owner))).toEqual([
            0, 0, 0,
        ]);
        await again(input(orderId));
        const before = await readHolds(shop.scope, owner);
        await expect(
            again(input(orderId, { fails: true, holdUntil: null })),
        ).rejects.toThrow('Invented fault');
        const after = await readHolds(shop.scope, owner);
        expect(countsOf(after)).toEqual([1, 1, 1]);
        expect(after.places[0]?.hold_until).toEqual(
            before.places[0]?.hold_until,
        );
    });
});
