import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    ContainerRegistrationKeys,
    Modules,
    PromotionStatus,
} from '@medusajs/framework/utils';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { makeSession } from '@minomarkt/medusa/src/workflows/account/customer-token';
import { readCartView } from '@minomarkt/medusa/src/workflows/cart-reading/read-cart-view';
import { reopenCart } from '@minomarkt/medusa/src/workflows/checkout/reopen-cart';
import {
    subjectText,
    SubjectType,
} from '@minomarkt/medusa/src/workflows/messages/person-message';
import { expireHold } from '@minomarkt/medusa/src/workflows/payments/expire-hold';
import { startPayment } from '@minomarkt/medusa/src/workflows/payments/start-payment';
import { removeOldCarts } from '@minomarkt/medusa/src/workflows/running/clean-up/carts';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ReopenedCart } from '@minomarkt/shared/shapes/cart';
import { ChangedOrder } from '@minomarkt/shared/shapes/checkout';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import {
    CouponUseState,
    OrderState,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { differenceInHours } from 'date-fns';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { accountsOf, newAddress } from '../account/accounts.ts';
import {
    makeCoupon,
    makeDish,
    makePackage,
    passHours,
    saveSetting,
    unpublish,
    Visitor,
} from '../cart/cart-shop.ts';
import type { MadeProduct } from '../catalogue/catalogue.ts';
import { makeStaff } from '../customers/invented-owner.ts';
import { guest, inputFor, nextTime, place } from '../money/ordering.ts';
import { findFreePort } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';

const INVENTED_KEY = `test_${'a'.repeat(30)}`;
const POINTS = 100;
const PIECES_LEFT = 1;

interface Ordered {
    readonly key: string;
    readonly number: number;
    readonly orderId: string;
}

interface Asked {
    readonly cancelsOrder?: boolean;
    readonly cartId?: string | null;
    readonly press?: string;
    readonly language?: Locale;
    readonly token?: string;
}

let shop: StartedShop;
let mollie: ReturnType<typeof startMollie>;
let mollieAddress: string;
let orders: OrdersService;
let owner: StaffPerson;
let grill: MadeProduct;
let soup: MadeProduct;
let presses = 0;

async function recordOf({ orderId }: Pick<Ordered, 'orderId'>) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    if (record === undefined) {
        throw new Error(`Order ${orderId} has no record.`);
    }
    return record;
}

async function fill(visitor: Visitor, phone = '0612345678'): Promise<void> {
    await visitor.order(grill.productId, 2);
    await visitor.change('details', {
        details: {
            email: 'anna@example.test',
            firstName: 'Anna',
            note: 'Graag warm',
            phone,
            pickup: nextTime(),
        },
    });
}

async function orderOf(visitor: Visitor): Promise<Ordered> {
    const { orderId } = await place(
        shop.scope,
        await inputFor(shop.scope, visitor.cartId, {
            method: PayMethod.Ideal,
            way: WayToPay.Online,
        }),
    );
    await startPayment(shop.scope).run({
        input: {
            ...guest(),
            cardToken: null,
            method: PayMethod.Ideal,
            orderId,
        },
    });
    const { access_key, visible_number } = await recordOf({ orderId });
    return { key: access_key, number: visible_number, orderId };
}

async function newOrder() {
    const visitor = await Visitor.withCart(shop);
    await fill(visitor);
    return { order: await orderOf(visitor), visitor };
}

async function countStock({
    productId,
    variantId,
}: MadeProduct): Promise<void> {
    const { scope } = shop;
    await scope
        .resolve(Modules.PRODUCT)
        .updateProductVariants(variantId, { manage_inventory: true });
    const inventory = scope.resolve(Modules.INVENTORY);
    const { id } = await inventory.createInventoryItems({
        sku: `voorraad-${crypto.randomUUID()}`,
    });
    const [place] = await scope
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({});
    await inventory.createInventoryLevels({
        inventory_item_id: id,
        location_id: place?.id ?? '',
        stocked_quantity: PIECES_LEFT,
    });
    const [profile] = await scope
        .resolve(Modules.FULFILLMENT)
        .listShippingProfiles();
    await scope.resolve(ContainerRegistrationKeys.LINK).create([
        {
            [Modules.PRODUCT]: { variant_id: variantId },
            [Modules.INVENTORY]: { inventory_item_id: id },
            data: { required_quantity: 1 },
        },
        {
            [Modules.PRODUCT]: { product_id: productId },
            [Modules.FULFILLMENT]: { shipping_profile_id: profile?.id },
        },
    ]);
}

async function press(
    { key, number }: Ordered,
    {
        cancelsOrder = true,
        cartId = null,
        press: pressKey = crypto.randomUUID(),
        language = DEFAULT_LOCALE,
        token = '',
    }: Asked = {},
): Promise<unknown> {
    presses += 1;
    const response = await shop.ask(
        `/store/shop/orders/${number}/change?key=${key}`,
        {
            body: JSON.stringify({ cancelsOrder, cartId, key: pressKey }),
            headers: {
                'content-type': 'application/json',
                'x-visitor-ip': `203.0.113.${presses}`,
                'x-medusa-locale': language,
                ...(token && { authorization: `Bearer ${token}` }),
            },
            method: 'POST',
        },
    );
    return response.json();
}

function pressHere(
    { key, number }: Ordered,
    cartId: string | null = null,
): Promise<unknown> {
    return reopenCart(shop.scope, {
        actor: { kind: ActorKind.Guest },
        asked: { customerId: null, key, number: String(number) },
        input: { cancelsOrder: true, cartId, key: crypto.randomUUID() },
        language: DEFAULT_LOCALE,
    });
}

async function reopened(order: Ordered, asked: Asked = {}) {
    return ReopenedCart.parse(await press(order, asked));
}

function attemptsOf({ orderId }: Ordered) {
    return shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments(
            { order_id: orderId },
            { order: { attempt: 'DESC' } },
        );
}

async function chooseAtMollie(
    order: Ordered,
    choice: PaymentChoice,
): Promise<void> {
    const [attempt] = await attemptsOf(order);
    await fetch(`${mollieAddress}/pay/${attempt?.mollie_id}`, {
        body: new URLSearchParams({ choice }),
        method: 'POST',
        redirect: 'manual',
    });
}

function messagesAbout({ orderId }: Ordered) {
    return shop.scope.resolve<SystemService>(SYSTEM_MODULE).listMessages({
        subject: subjectText({ id: orderId, type: SubjectType.Order }),
    });
}

beforeAll(async () => {
    const port = await findFreePort();
    mollieAddress = `http://127.0.0.1:${port}`;
    mollie = startMollie({
        file: path.join(tmpdir(), `mollie-${crypto.randomUUID()}.json`),
        port,
    });
    shop = await startShop({
        settings: { MOLLIE_API_ENDPOINT: mollieAddress },
    });
    await shop.worker.stop();
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).createSettings({
        content: {},
        encrypted_keys: { mollieKey: encryptText(INVENTED_KEY) },
        group: SettingGroup.Keys,
    });
    await saveSetting(shop.scope, SettingGroup.Points, {
        enabled: true,
        minimumPoints: 100,
    });
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    owner = await makeStaff(shop.scope);
    grill = await makeDish(shop.scope, 'Grillschotel', 12.45);
    soup = await makeDish(shop.scope, 'Soep', 5.5);
});

afterEach(() => {
    vi.restoreAllMocks();
});

afterAll(async () => {
    await shop.stop();
    await mollie.stop();
});

describe('opening the cart of an unpaid order again', () => {
    it('gives dishes and details back after a failed payment', async () => {
        const { order, visitor } = await newOrder();
        const before = await visitor.read();
        await chooseAtMollie(order, PaymentChoice.Failed);
        const { cart, cartId, lines } = await reopened(order);
        expect(cartId).not.toBe(visitor.cartId);
        expect(cart).toMatchObject({
            changes: [],
            contact: before.contact,
            count: before.count,
            note: 'Graag warm',
            openOrder: null,
            pickup: before.pickup,
        });
        expect(cart.amounts.total).toEqual(before.amounts.total);
        expect(lines).toEqual([
            {
                newLineId: cart.lines[0]?.id,
                oldLineId: before.lines[0]?.id,
            },
        ]);
        expect((await recordOf(order)).state).toBe(OrderState.Cancelled);
    });

    it('queues the cancellation for the shop only', async () => {
        const { order } = await newOrder();
        const earlier = await messagesAbout(order);
        const before = new Set(earlier.map(({ id }) => id));
        await reopened(order);
        const added = (await messagesAbout(order)).filter(
            ({ id }) => !before.has(id),
        );
        expect(added.map(({ kind }) => kind).toSorted()).toEqual([
            'order_cancelled',
            'shop_order_cancelled',
        ]);
    });

    it('opens an order whose time to pay is over', async () => {
        const { order } = await newOrder();
        const { id } = await recordOf(order);
        await orders.updateOrderRecords({
            hold_until: addMinutes(new Date(), -1),
            id,
        });
        await expireHold(shop.scope, { orderId: order.orderId });
        expect((await reopened(order)).cart.count).toBe(2);
    });

    it('stays as long as its new cookie, and the order with it', async () => {
        const { order, visitor } = await newOrder();
        await passHours(shop.scope, visitor.cartId, 100);
        await removeOldCarts(shop.scope);
        expect((await visitor.read()).openOrder).not.toBeNull();
        const { cart, cartId } = await reopened(order);
        const hours = differenceInHours(cart.keptUntil, new Date(), {
            roundingMethod: 'round',
        });
        expect(hours).toBe(48);
        await passHours(shop.scope, cartId, 47);
        await removeOldCarts(shop.scope);
        expect(
            (await readCartView(shop.scope, cartId, DEFAULT_LOCALE)).count,
        ).toBe(2);
    });

    it('gives the order when it was paid meanwhile', async () => {
        const { order } = await newOrder();
        await chooseAtMollie(order, PaymentChoice.Paid);
        const answer = ChangedOrder.parse(await press(order));
        expect(answer).toMatchObject({ state: OrderState.Received });
    });

    it('does not cancel an order that is being paid without a yes', async () => {
        const { order } = await newOrder();
        const asked = { cancelsOrder: false, press: crypto.randomUUID() };
        expect(ShopProblem.parse(await press(order, asked))).toMatchObject({
            code: ProblemCode.CartAlreadyOrdered,
            values: {
                address: expect.stringContaining(
                    `/${order.number}/`,
                ) as unknown,
            },
        });
        expect((await recordOf(order)).state).toBe(
            OrderState.WaitingForPayment,
        );
        const [attempt] = await attemptsOf(order);
        expect(attempt?.state).toBe(PaymentState.Open);

        await reopened(order, { ...asked, cancelsOrder: true });
        expect((await recordOf(order)).state).toBe(OrderState.Cancelled);
    });

    it.each([PaymentChoice.Failed, PaymentChoice.Canceled])(
        'asks nothing after a payment that ended: %s',
        async (choice) => {
            const { order } = await newOrder();
            await chooseAtMollie(order, choice);
            const { cart } = await reopened(order, { cancelsOrder: false });
            expect(cart.count).toBe(2);
        },
    );

    it('changes nothing while the bank still checks', async () => {
        const { order } = await newOrder();
        const payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [attempt] = await attemptsOf(order);
        await payments.updateMolliePayments({
            id: attempt?.id ?? '',
            mollie_id: null,
            state: PaymentState.Pending,
        });
        expect(ShopProblem.parse(await press(order)).code).toBe(
            ProblemCode.PaymentUnanswered,
        );
        expect((await recordOf(order)).state).toBe(
            OrderState.WaitingForPayment,
        );
    });
});

describe('pressing more than once', () => {
    it('shows the same reopened cart in the new language', async () => {
        await shop.scope.resolve(Modules.TRANSLATION).createTranslations([
            {
                locale_code: Locale.Turkish,
                reference: 'product',
                reference_id: grill.productId,
                translations: { title: 'Izgara tabağı' },
            },
        ]);
        const { order } = await newOrder();
        const pressKey = crypto.randomUUID().padEnd(200, 'b');
        const first = await reopened(order, { press: pressKey });
        const second = await reopened(order, {
            language: Locale.Turkish,
            press: pressKey,
        });
        expect(first.cart.lines[0]?.name).toBe('Grillschotel');
        expect(second.cart.lines[0]?.name).toBe('Izgara tabağı');
        expect(second.cart.count).toBe(first.cart.count);
        expect(second.lines).toEqual(first.lines);
        expect(second.cartId).toBe(first.cartId);
    });

    it('closes the order once for two presses at once', async () => {
        const { order } = await newOrder();
        const answers = await Promise.all([reopened(order), reopened(order)]);
        expect(answers.map(({ cart }) => cart.count)).toEqual([2, 2]);
        expect(
            await orders.listOrderStateChanges({
                order_id: order.orderId,
                to_state: OrderState.Cancelled,
            }),
        ).toHaveLength(1);
    });

    it('does not lose the dishes when the answer never arrived', async () => {
        const { order, visitor } = await newOrder();
        await press(order);
        const left = await visitor.read();
        expect(left.count).toBe(2);
        expect(left.openOrder?.address).toContain(`/${order.number}/`);
        expect((await reopened(order)).cart.count).toBe(2);
    });
});

describe('what comes along', () => {
    it('shows a dish that went off, and keeps the others', async () => {
        const visitor = await Visitor.withCart(shop);
        const gone = await makeDish(shop.scope, 'Eenmalig', 4);
        await fill(visitor);
        await visitor.order(gone.productId);
        const order = await orderOf(visitor);
        await unpublish(shop.scope, gone.productId);
        const { cart } = await reopened(order);
        expect(cart.lines.map(({ name }) => name)).toEqual([
            'Grillschotel',
            'Eenmalig',
        ]);
        expect(cart.lines[1]?.problems).not.toEqual([]);
    });

    it('takes the last piece along that this order held', async () => {
        const visitor = await Visitor.withCart(shop);
        const last = await makeDish(shop.scope, 'Laatste', 6);
        await countStock(last);
        await fill(visitor);
        await visitor.order(last.productId);
        const { cart } = await reopened(await orderOf(visitor));
        expect(cart.lines.at(-1)?.problems).toEqual([]);
    });

    it('keeps a package with its saving', async () => {
        const visitor = await Visitor.withCart(shop);
        const lunch = await makePackage(
            shop.scope,
            [
                [grill.productId, 1],
                [soup.productId, 1],
            ],
            200,
        );
        await fill(visitor);
        await visitor.orderPackage(lunch);
        const before = await visitor.read();
        const { cart, lines } = await reopened(await orderOf(visitor));
        expect(cart.packages).toHaveLength(1);
        expect(cart.packages[0]?.savingCents).toBe(
            before.packages[0]?.savingCents,
        );
        expect(lines).toHaveLength(3);
    });

    it('frees a coupon that works once, and uses it again', async () => {
        const visitor = await Visitor.withCart(shop);
        const coupon = await makeCoupon(shop.scope, owner, {
            conditions: { timesInTotal: 1 },
        });
        await fill(visitor);
        await visitor.change('coupon', { code: coupon.code });
        const { cart } = await reopened(await orderOf(visitor));
        expect(cart.coupons.map(({ code }) => code)).toEqual([coupon.code]);
        expect(
            await shop.scope
                .resolve<CouponsService>(COUPONS_MODULE)
                .listCouponUses({
                    promotion_id: coupon.id,
                    state: CouponUseState.Used,
                }),
        ).toEqual([]);
    });

    it('names a coupon that no longer works', async () => {
        const visitor = await Visitor.withCart(shop);
        const coupon = await makeCoupon(shop.scope, owner);
        await fill(visitor);
        await visitor.change('coupon', { code: coupon.code });
        const order = await orderOf(visitor);
        await shop.scope.resolve(Modules.PROMOTION).updatePromotions({
            id: coupon.id,
            status: PromotionStatus.INACTIVE,
        });
        const { cart, cartId } = await reopened(order);
        expect(cart.coupons).toEqual([]);
        expect(cart.changes.map(({ name }) => name)).toEqual([coupon.code]);
        const later = await readCartView(shop.scope, cartId, DEFAULT_LOCALE);
        expect(later.changes).toEqual(cart.changes);
    });

    it('gives points back and spends them again', async () => {
        const points = shop.scope.resolve<PointsService>(POINTS_MODULE);
        const customerId = await accountsOf(shop).makeAccount(newAddress());
        await points.add(shop.scope, {
            customerId,
            expiresAt: null,
            key: crypto.randomUUID(),
            orderId: null,
            person: owner.id,
            points: POINTS,
            reason: 'Verzonnen',
        });
        const { token } = await makeSession(shop.scope, {
            customerId,
            staySignedIn: false,
        });
        const visitor = await Visitor.withCart(shop, customerId);
        await fill(visitor);
        await visitor.change('points', { points: POINTS });
        const order = await orderOf(visitor);
        expect((await points.readBalance(customerId)).free).toBe(0);
        const answer = await reopened(order, { token });
        expect(answer.cart.points).toMatchObject({
            balance: POINTS,
            spent: POINTS,
        });
    });
});

describe('a browser that has another cart', () => {
    it('gets the dishes next to its own', async () => {
        const { order } = await newOrder();
        const other = await Visitor.withCart(shop);
        await other.order(soup.productId);
        const { cart, cartId } = await reopened(order, {
            cartId: other.cartId,
        });
        expect(cartId).toBe(other.cartId);
        expect(cart.lines.map(({ name }) => name)).toEqual([
            'Soep',
            'Grillschotel',
        ]);
    });

    it('keeps its cart as it was when the order cannot be closed', async () => {
        const { order } = await newOrder();
        const other = await Visitor.withCart(shop);
        await other.order(soup.productId);
        const before = await other.read();
        vi.spyOn(orders, 'createOrderStateChanges').mockRejectedValue(
            new Error('Invented fault'),
        );
        await expect(pressHere(order, other.cartId)).rejects.toThrow(
            'Invented fault',
        );
        vi.restoreAllMocks();
        const after = await other.read();
        expect(after.lines.map(({ id, pieces }) => [id, pieces])).toEqual(
            before.lines.map(({ id, pieces }) => [id, pieces]),
        );
        expect(after.note).toBe(before.note);
        expect(after.pickup).toEqual(before.pickup);
        expect((await recordOf(order)).state).toBe(
            OrderState.WaitingForPayment,
        );
    });
});

it('closes nothing when the dishes cannot be copied', async () => {
    const { order } = await newOrder();
    vi.spyOn(
        shop.scope.resolve(Modules.CART),
        'addLineItems',
    ).mockRejectedValue(new Error('Invented fault'));
    await expect(pressHere(order)).rejects.toThrow('Invented fault');
    expect((await recordOf(order)).state).toBe(OrderState.WaitingForPayment);
});

it('gives nothing to somebody without the key', async () => {
    const { order } = await newOrder();
    const answer = await press({ ...order, key: 'wrong' });
    expect(ShopProblem.parse(answer).code).toBe(ProblemCode.NotFound);
    expect((await recordOf(order)).state).toBe(OrderState.WaitingForPayment);
});

it('leaves the order payable while ordering is off', async () => {
    const { order } = await newOrder();
    await saveSetting(shop.scope, SettingGroup.Ordering, { enabled: false });
    expect(ShopProblem.parse(await press(order)).code).toBe(
        ProblemCode.OrderingOff,
    );
    expect((await recordOf(order)).state).toBe(OrderState.WaitingForPayment);
});
