import type { ExecArgs } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    choiceGroups,
    type ChoiceKey,
} from '@minomarkt/infra/start-data/data/choices';
import { coupons } from '@minomarkt/infra/start-data/data/coupons';
import {
    type CustomerKey,
    customers,
} from '@minomarkt/infra/start-data/data/customers';
import type { DishKey } from '@minomarkt/infra/start-data/data/dishes';
import {
    type Order,
    type OrderRefund,
    orders,
    PaymentAnswer,
} from '@minomarkt/infra/start-data/data/orders';
import { packages } from '@minomarkt/infra/start-data/data/packages';
import { addMinutes, dayOf, timeOf } from '@minomarkt/shared/dates';
import type { DishOrder, PackageOrder } from '@minomarkt/shared/shapes/cart';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { EnterOrderInput } from '@minomarkt/shared/shapes/order';
import type { ContactInput } from '@minomarkt/shared/shapes/people';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { type RefundTarget, RefundWhat } from '@minomarkt/shared/shapes/refund';
import type { ActorInput, StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    CancelCause,
    OrderState,
    PointsKind,
    PointsState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { ORDERS_MODULE } from '../modules/orders';
import { readRecord } from '../modules/orders/history';
import type { OrdersService } from '../modules/orders/service';
import { PACKAGES_MODULE } from '../modules/packages';
import type { PackagesService } from '../modules/packages/service';
import { POINTS_MODULE } from '../modules/points';
import { PointsCause, type PointsService } from '../modules/points/service';
import { actorOf } from '../modules/staff/access/log';
import { readSettings } from '../modules/system/settings/read';
import { addCoupon } from '../workflows/cart/add-coupon';
import { addDish } from '../workflows/cart/add-dish';
import { addPackage } from '../workflows/cart/add-package';
import { calculateCart } from '../workflows/cart/apply-amounts';
import { makeCart } from '../workflows/cart/make-cart';
import { readCart } from '../workflows/cart/read-cart';
import { setDetails } from '../workflows/cart/set-details';
import { setPoints } from '../workflows/cart/set-points';
import { orderAndPay } from '../workflows/checkout/order-and-pay';
import { findOrderOfCart } from '../workflows/hooks/complete-cart';
import {
    enterOrder,
    previewEnteredOrder,
} from '../workflows/orders/enter-order';
import { handOver } from '../workflows/orders/hand-over';
import { makeReady } from '../workflows/orders/make-ready';
import { notPickedUp } from '../workflows/orders/not-picked-up';
import { startPreparing } from '../workflows/orders/start-preparing';
import { readOrderMoney } from '../workflows/place/read-order-money';
import { startCancel } from '../workflows/refunds/cancel-order';
import { previewRefund } from '../workflows/refunds/preview-refund';
import { refundByHand } from '../workflows/refunds/refund-by-hand';
import { refundOrder } from '../workflows/refunds/refund-order';
import { removeCarts } from '../workflows/running/clean-up/carts';
import {
    payStateOf,
    readPaymentRows,
} from '../workflows/staff-orders/read/order-money';
import { atMoment } from './clock';
import {
    dateOf,
    type KnownChoices,
    readChoiceIds,
    readDishIds,
    readOwner,
} from './example-shop';
import {
    answerPayments,
    chargeBack,
    endHold,
    mollieAnswers,
    setRefundAnswer,
} from './pretend-mollie';

const CartsFound = z.array(z.object({ id: z.string() }));

type Container = ExecArgs['container'];

interface Shop {
    readonly choices: KnownChoices;
    readonly container: Container;
    readonly customerIds: ReadonlyMap<CustomerKey, string>;
    readonly dishIds: ReadonlyMap<DishKey, string>;
    readonly owner: StaffPerson;
    readonly slotMinutes: number;
}

interface MadeOrder {
    readonly order: Order;
    readonly orderId: string;
    readonly placedAt: Date;
}

const MINUTES_BEFORE_NOW = 60;
const MINUTES_TO_PREPARE = 20;
const MINUTES_TO_WAIT = 5;
const MINUTES_AFTER_PICKUP = 60;

const STEPS_TO = {
    [OrderState.CancelRequested]: [],
    [OrderState.Cancelled]: [],
    [OrderState.NotPickedUp]: [
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.NotPickedUp,
    ],
    [OrderState.PaymentExpired]: [],
    [OrderState.PickedUp]: [
        OrderState.Preparing,
        OrderState.Ready,
        OrderState.PickedUp,
    ],
    [OrderState.Preparing]: [OrderState.Preparing],
    [OrderState.Ready]: [OrderState.Preparing, OrderState.Ready],
    [OrderState.Received]: [],
    [OrderState.WaitingForPayment]: [],
} as const satisfies Record<OrderState, readonly OrderState[]>;

type Step = (typeof STEPS_TO)[OrderState][number];

const MINUTES_FROM_PICKUP = {
    [OrderState.NotPickedUp]: MINUTES_AFTER_PICKUP,
    [OrderState.PickedUp]: 0,
    [OrderState.Preparing]: -MINUTES_TO_PREPARE,
    [OrderState.Ready]: -MINUTES_TO_WAIT,
} as const satisfies Record<Step, number>;

function required<Value>(value: Value | undefined, what: string): Value {
    if (value === undefined) {
        throw new Error(`The example shop has no ${what}`);
    }
    return value;
}

function earliest(...moments: readonly Date[]): Date {
    return new Date(Math.min(...moments.map((moment) => moment.getTime())));
}

function keyOf({ key }: Order): string {
    return `start-data:${key}`;
}

function placingMoment({ payment, placedAt, state }: Order): Date {
    const now = new Date();
    if (state === OrderState.WaitingForPayment) {
        return now;
    }
    const isExpired =
        state === OrderState.PaymentExpired ||
        (payment.way === WayToPay.Online &&
            payment.attempts.some(
                ({ answer }) => answer === PaymentAnswer.Late,
            ));
    return earliest(
        dateOf(placedAt),
        isExpired ? addMinutes(now, -MINUTES_BEFORE_NOW) : now,
    );
}

function pickupOf({ slotMinutes }: Shop, { pickupAt }: Order): ChosenTime {
    const start = dateOf(pickupAt);
    return {
        day: dayOf(start),
        end: timeOf(addMinutes(start, slotMinutes)),
        start: timeOf(start),
    };
}

function answersFor(
    { choices: { choiceIds, groupIds } }: Shop,
    keys: readonly ChoiceKey[],
): ChoiceAnswers {
    return choiceGroups.flatMap(({ choices, key }) => {
        const chosen = choices.filter((choice) => keys.includes(choice.key));
        return chosen.length === 0
            ? []
            : [
                  {
                      choiceIds: chosen.map((choice) =>
                          required(choiceIds.get(choice.key), choice.key),
                      ),
                      groupId: required(groupIds.get(key), key),
                  },
              ];
    });
}

function dishesOf(shop: Shop, { lines }: Order): DishOrder[] {
    return lines.map(({ amount, choices, dish }) => ({
        choices: answersFor(shop, choices),
        dishId: required(shop.dishIds.get(dish), dish),
        pieces: amount,
    }));
}

async function packagesOf(shop: Shop, order: Order): Promise<PackageOrder[]> {
    const { container, dishIds } = shop;
    const service = container.resolve<PackagesService>(PACKAGES_MODULE);
    return Promise.all(
        order.packages.map(async ({ choices, package: key }) => {
            const address = packages.find((one) => one.key === key)?.address;
            const [product] = await container
                .resolve(Modules.PRODUCT)
                .listProducts({ handle: address }, { select: ['id'] });
            const packageId = required(product?.id, key);
            const items = await service.listPackageItems({
                package_id: packageId,
            });
            return {
                items: items.map(({ id, product_id: dishId }) => ({
                    choices: answersFor(
                        shop,
                        choices.find(({ dish }) => dishIds.get(dish) === dishId)
                            ?.choices ?? [],
                    ),
                    itemId: id,
                })),
                packageId,
                pieces: 1,
            };
        }),
    );
}

function contactOf({ buyer }: Order): ContactInput {
    if ('guest' in buyer) {
        return buyer.guest;
    }
    const { email, firstName, lastName, phone } = required(
        customers.find(({ key }) => key === buyer.customer),
        buyer.customer,
    );
    return { email, firstName, lastName, phone };
}

function customerIdOf({ customerIds }: Shop, { buyer }: Order): string | null {
    return 'guest' in buyer
        ? null
        : required(customerIds.get(buyer.customer), buyer.customer);
}

function buyerAct(shop: Shop, order: Order): ActorInput {
    const customerId = customerIdOf(shop, order);
    return {
        actor:
            customerId === null
                ? { kind: ActorKind.Guest }
                : { customerId, kind: ActorKind.Customer },
        channel: Channel.Site,
        key: keyOf(order),
    };
}

function ownerAct({ owner }: Shop, key: string): ActorInput {
    return { actor: actorOf(owner), channel: Channel.Dashboard, key };
}

function firstMethodOf({ payment }: Order) {
    return payment.way === WayToPay.Online
        ? (payment.attempts[0]?.method ?? null)
        : null;
}

async function findOrMakeCart(
    { container }: Shop,
    act: ActorInput,
): Promise<{ cartId: string; orderId: string | null }> {
    const carts = container.resolve(Modules.CART);
    const known = await findCart(container, act.key);
    if (known?.orderId) {
        return known;
    }
    if (known) {
        await removeCarts(container, [known.cartId]);
    }
    const { result } = await makeCart(container).run({ input: act });
    await carts.updateCarts(result.cartId, { metadata: { entered: act.key } });
    return { cartId: result.cartId, orderId: null };
}

async function findCart(
    container: Container,
    key: string,
): Promise<{ cartId: string; orderId: string | null } | null> {
    const { data } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: ['id'],
            filters: { metadata: { entered: key } },
            pagination: { take: 1 },
        });
    const [cart] = CartsFound.parse(data);
    return cart
        ? {
              cartId: cart.id,
              orderId: await findOrderOfCart(container, cart.id),
          }
        : null;
}

async function fillCart(
    shop: Shop,
    order: Order,
    cartId: string,
    pickup: ChosenTime,
): Promise<void> {
    const { container } = shop;
    const act = buyerAct(shop, order);
    const part = (name: string) => ({
        ...act,
        cartId,
        key: `${act.key}:${name}`,
    });
    for (const [place, dish] of dishesOf(shop, order).entries()) {
        await addDish(container).run({
            input: { ...part(`dish-${place}`), ...dish },
        });
    }
    const copies = await packagesOf(shop, order);
    for (const [place, copy] of copies.entries()) {
        await addPackage(container).run({
            input: { ...part(`package-${place}`), ...copy },
        });
    }
    const contact = contactOf(order);
    await setDetails(container).run({
        input: {
            ...part('details'),
            details: {
                ...contact,
                email: contact.email ?? '',
                method: firstMethodOf(order),
                note: order.customerNote,
                pickup,
                way: order.payment.way,
            },
        },
    });
    for (const key of order.coupons) {
        const { code } = required(
            coupons.find((coupon) => coupon.key === key),
            key,
        );
        await addCoupon(container).run({
            input: { ...part(`coupon-${key}`), code },
        });
    }
    if (order.points > 0) {
        await setPoints(container).run({
            input: { ...part('points'), points: order.points },
        });
    }
}

async function placeOnSite(
    shop: Shop,
    order: Order,
    pickup: ChosenTime,
): Promise<string> {
    const { container } = shop;
    const act = buyerAct(shop, order);
    const { cartId } = await findOrMakeCart(shop, act);
    await fillCart(shop, order, cartId, pickup);
    const { amounts } = await calculateCart(
        container,
        await readCart(container, cartId),
    );
    const { orderId } = await orderAndPay(container, {
        ...act,
        agreedChanges: [],
        cardToken: null,
        cartId,
        expectedTotalCents: amounts.total.netCents,
        measuring: null,
        method: firstMethodOf(order),
        orderPass: null,
        origin: { detail: '', source: order.source },
        overTheLimit: false,
        pickup,
        pickupConfirmed: true,
        way: order.payment.way,
    });
    return orderId;
}

async function enterByOwner(
    shop: Shop,
    order: Order,
    pickup: ChosenTime,
): Promise<string> {
    const { container } = shop;
    const wanted: Omit<EnterOrderInput, 'expectedTotalCents'> = {
        ...ownerAct(shop, keyOf(order)),
        contact: contactOf(order),
        couponCode: null,
        customerId: customerIdOf(shop, order),
        dishes: dishesOf(shop, order),
        method: firstMethodOf(order),
        note: order.customerNote,
        overTheLimit: false,
        packages: await packagesOf(shop, order),
        pickup,
        points: order.points,
        way: order.payment.way,
    };
    const { amounts } = await previewEnteredOrder(container, wanted);
    const { orderId } = await enterOrder(container, {
        ...wanted,
        expectedTotalCents: amounts.total.netCents,
    });
    return orderId;
}

async function takeStep(
    shop: Shop,
    { order, orderId }: MadeOrder,
    step: Step,
): Promise<void> {
    const { container } = shop;
    const input = { ...ownerAct(shop, `${keyOf(order)}:${step}`), orderId };
    switch (step) {
        case OrderState.Preparing: {
            await startPreparing(container).run({ input });
            return;
        }
        case OrderState.Ready: {
            await makeReady(container).run({ input });
            return;
        }
        case OrderState.PickedUp: {
            return handOver(container, input);
        }
        case OrderState.NotPickedUp: {
            return notPickedUp(container, input);
        }
    }
}

async function targetOf(
    shop: Shop,
    orderId: string,
    { of }: OrderRefund,
): Promise<RefundTarget> {
    if (of.kind === 'all') {
        return { what: RefundWhat.All };
    }
    if (of.kind === 'amount') {
        return { amountCents: of.amountCents, what: RefundWhat.Amount };
    }
    const { items = [] } = await shop.container
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { relations: ['items'] });
    return {
        lines: of.lines.map(({ amount, dish }) => ({
            lineId: required(
                items.find(
                    ({ product_id: id }) => id === shop.dishIds.get(dish),
                )?.id,
                dish,
            ),
            pieces: amount,
        })),
        what: RefundWhat.Lines,
    };
}

async function giveBack(
    shop: Shop,
    { order, orderId }: MadeOrder,
    refund: OrderRefund,
    place: number,
): Promise<void> {
    const { container } = shop;
    const act = ownerAct(shop, `${keyOf(order)}:refund-${place}`);
    const target = await targetOf(shop, orderId, refund);
    const preview = await previewRefund(container, { orderId, target });
    if (refund.way === RefundWay.ByHand) {
        await refundByHand(container, {
            ...act,
            amountCents: preview.amountCents,
            day: dayOf(new Date()),
            orderId,
            reason: refund.reason,
            triesAgain: null,
        });
        return;
    }
    await setRefundAnswer(container, orderId, refund.answer);
    await refundOrder(container, {
        ...act,
        orderId,
        previewKey: preview.key,
        reason: refund.reason,
        stock: preview.stockQuestions.map(({ choiceId, lineId }) => ({
            backInStock: false,
            choiceId,
            lineId,
        })),
        target,
    });
}

async function cancel(
    shop: Shop,
    { order, orderId }: MadeOrder,
): Promise<void> {
    const { container } = shop;
    const [refund] = order.refunds;
    if (refund) {
        await setRefundAnswer(container, orderId, refund.answer);
    }
    await startCancel(container, {
        ...ownerAct(shop, `${keyOf(order)}:cancel`),
        cause: CancelCause.Customer,
        orderId,
        reason: refund?.reason ?? '',
    });
}

async function addStaffNotes(
    { container, owner }: Shop,
    { order: { staffNotes }, orderId }: MadeOrder,
): Promise<void> {
    await container.resolve<OrdersService>(ORDERS_MODULE).createOrderNotes(
        staffNotes.map((text) => ({
            order_id: orderId,
            person: owner.id,
            text,
        })),
    );
}

async function bringToState(shop: Shop, made: MadeOrder): Promise<void> {
    const { container } = shop;
    const { order, orderId, placedAt } = made;
    const now = new Date();
    const pickupAt = dateOf(order.pickupAt);
    if (order.payment.way === WayToPay.Online) {
        const { attempts } = order.payment;
        await atMoment(placedAt, () =>
            answerPayments(container, orderId, attempts),
        );
    }
    if (order.state === OrderState.PaymentExpired) {
        await endHold(container, orderId);
    }
    for (const step of STEPS_TO[order.state]) {
        await atMoment(
            earliest(addMinutes(pickupAt, MINUTES_FROM_PICKUP[step]), now),
            () => takeStep(shop, made, step),
        );
    }
    const isCancelled =
        order.state === OrderState.Cancelled ||
        order.state === OrderState.CancelRequested;
    await atMoment(
        earliest(addMinutes(pickupAt, MINUTES_AFTER_PICKUP), now),
        async () => {
            if (isCancelled) {
                await cancel(shop, made);
                return;
            }
            for (const [place, refund] of order.refunds.entries()) {
                await giveBack(shop, made, refund, place);
            }
            if (order.isChargedBack) {
                const { paidCents } = await readOrderMoney(container, orderId);
                await chargeBack(container, orderId, paidCents);
            }
        },
    );
    await addStaffNotes(shop, made);
    const { state } = await readRecord(
        container.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    const payState = payStateOf(
        (await readPaymentRows(container, [orderId]))(orderId),
    );
    if (state !== order.state || payState !== order.payState) {
        throw new Error(
            `The order ${order.key} became ${state} and ${payState}, not ${order.state} and ${order.payState}`,
        );
    }
}

async function giveNumber(
    { container }: Shop,
    orderId: string,
    givenNumber: number,
): Promise<void> {
    const orders = container.resolve<OrdersService>(ORDERS_MODULE);
    const { id } = await readRecord(orders, orderId);
    await orders.updateOrderRecords({ id, visible_number: givenNumber });
}

async function ensureOrders(shop: Shop): Promise<void> {
    const planned = orders
        .map((order) => ({ order, placedAt: placingMoment(order) }))
        .toSorted(
            (one, other) => one.placedAt.getTime() - other.placedAt.getTime(),
        );
    for (const { order, placedAt } of planned) {
        if ((await findCart(shop.container, keyOf(order)))?.orderId) {
            continue;
        }
        const pickup = pickupOf(shop, order);
        const orderId = await atMoment(placedAt, () =>
            order.channel === Channel.Dashboard
                ? enterByOwner(shop, order, pickup)
                : placeOnSite(shop, order, pickup),
        );
        if (order.givenNumber !== null) {
            await giveNumber(shop, orderId, order.givenNumber);
        }
        await bringToState(shop, { order, orderId, placedAt });
    }
}

async function readCustomerIds(
    container: Container,
): Promise<Shop['customerIds']> {
    const accounts = await container
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { email: customers.map(({ email }) => email), has_account: true },
            { select: ['email', 'id'] },
        );
    return new Map(
        customers.flatMap(({ email, key }) => {
            const account = accounts.find((one) => one.email === email);
            return account ? [[key, account.id] as const] : [];
        }),
    );
}

async function ensurePoints({
    container,
    customerIds,
    owner,
}: Shop): Promise<void> {
    const service = container.resolve<PointsService>(POINTS_MODULE);
    const wanted = customers.flatMap(({ key: customer, points }) =>
        points.map((gift, place) => ({
            cause: PointsCause.Correction,
            customer_id: required(customerIds.get(customer), customer),
            expires_at: gift.expiresAt && dateOf(gift.expiresAt),
            key: `start-data:points:${customer}:${place}`,
            kind: PointsKind.Manual,
            person: owner.id,
            points: gift.points,
            reason: gift.reason,
            state: PointsState.Final,
        })),
    );
    const known = await service.listPointsEntries({
        key: wanted.map(({ key }) => key),
    });
    await service.createPointsEntries(
        wanted.filter(({ key }) => known.every((entry) => entry.key !== key)),
    );
}

export default async function loadOrders({
    container,
}: ExecArgs): Promise<void> {
    if (!(await mollieAnswers())) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn('Overgeslagen: bestellingen, want de nep-Mollie draait niet');
        return;
    }
    const { slotMinutes } = await readSettings(SettingGroup.Pickup);
    const shop: Shop = {
        choices: await readChoiceIds(container),
        container,
        customerIds: await readCustomerIds(container),
        dishIds: await readDishIds(container),
        owner: await readOwner(container),
        slotMinutes,
    };
    await ensurePoints(shop);
    await ensureOrders(shop);
}
