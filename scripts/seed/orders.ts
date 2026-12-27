import type { MedusaContainer } from '@medusajs/framework/types';
import { readEnvironment } from '@minomarkt/medusa/src/environment';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import { readRecord } from '@minomarkt/medusa/src/modules/orders/history';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import {
    PointsCause,
    type PointsService,
} from '@minomarkt/medusa/src/modules/points/service';
import { actorOf } from '@minomarkt/medusa/src/modules/staff/access/log';
import { readSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { addCoupon } from '@minomarkt/medusa/src/workflows/cart/add-coupon';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { addPackage } from '@minomarkt/medusa/src/workflows/cart/add-package';
import { calculateCart } from '@minomarkt/medusa/src/workflows/cart/apply-amounts';
import { makeCart } from '@minomarkt/medusa/src/workflows/cart/make-cart';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { setDetails } from '@minomarkt/medusa/src/workflows/cart/set-details';
import { setPoints } from '@minomarkt/medusa/src/workflows/cart/set-points';
import { orderAndPay } from '@minomarkt/medusa/src/workflows/checkout/order-and-pay';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { readAttempts } from '@minomarkt/medusa/src/workflows/payments/attempts';
import { askMollie } from '@minomarkt/medusa/src/workflows/payments/settle-payment';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { addMinutes, dayOf, timeOf } from '@minomarkt/shared/dates';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { ActorInput, StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    CancelCause,
    OrderState,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { choiceGroups, dishes, packages } from './catalogue.ts';
import { customers, type Order, orders } from './people.ts';
import { atMoment, dateOf, idOf } from './tools.ts';

type Ids = ReadonlyMap<string, string>;

interface Shop {
    readonly choiceIds: Ids;
    readonly container: MedusaContainer;
    readonly customerIds: Ids;
    readonly dishIds: Ids;
    readonly groupIds: Ids;
    readonly owner: StaffPerson;
    readonly packageIds: Ids;
}

const MINUTES_TO_PREPARE = 20;
const MINUTES_TO_WAIT = 5;
const MINUTES_AFTER_PICKUP = 60;

function notLater(moment: Date): Date {
    return new Date(Math.min(moment.getTime(), Date.now()));
}

function answersFor(
    { choiceIds, groupIds }: Shop,
    dishKey: string,
    chosen: readonly string[] = [],
): ChoiceAnswers {
    const ofDish = dishes.find(({ key }) => key === dishKey)?.choiceGroups;
    return choiceGroups.flatMap(({ choices, key }) => {
        const wanted = choices.filter((choice) => chosen.includes(choice.key));
        return wanted.length > 0 && ofDish?.some((one) => one === key)
            ? [
                  {
                      choiceIds: wanted.map((choice) =>
                          idOf(choiceIds, choice.key),
                      ),
                      groupId: idOf(groupIds, key),
                  },
              ]
            : [];
    });
}

function buyerOf({ customerIds }: Shop, { buyer, key }: Order) {
    if (typeof buyer !== 'string') {
        const act: ActorInput = {
            actor: { kind: ActorKind.Guest },
            channel: Channel.Site,
            key,
        };
        return { act, contact: buyer };
    }
    const customer = customers.find((one) => one.key === buyer);
    if (customer === undefined) {
        throw new Error(`The seed has no customer ${buyer}.`);
    }
    const act: ActorInput = {
        actor: {
            customerId: idOf(customerIds, buyer),
            kind: ActorKind.Customer,
        },
        channel: Channel.Site,
        key,
    };
    return { act, contact: customer };
}

async function addPackages(
    shop: Shop,
    order: Order,
    act: ActorInput,
    cartId: string,
): Promise<void> {
    const service = shop.container.resolve<PackagesService>(PACKAGES_MODULE);
    for (const { choices, package: key } of order.packages ?? []) {
        const packageId = idOf(shop.packageIds, key);
        const wanted = packages.find((one) => one.key === key)?.items ?? [];
        const items = await service.listPackageItems({ package_id: packageId });
        await addPackage(shop.container).run({
            input: {
                ...act,
                cartId,
                items: items.map(({ id, product_id: dishId }) => ({
                    choices: answersFor(
                        shop,
                        wanted.find(
                            ({ dish }) => idOf(shop.dishIds, dish) === dishId,
                        )?.dish ?? '',
                        choices,
                    ),
                    itemId: id,
                })),
                key: `${order.key}:${key}`,
                packageId,
                pieces: 1,
            },
        });
    }
}

async function place(
    shop: Shop,
    order: Order,
    slotMinutes: number,
): Promise<string> {
    const { container } = shop;
    const { act, contact } = buyerOf(shop, order);
    const start = dateOf(order.pickupAt);
    const pickup = {
        day: dayOf(start),
        end: timeOf(addMinutes(start, slotMinutes)),
        start: timeOf(start),
    };
    const way = order.method === null ? WayToPay.Cash : WayToPay.Online;
    const { result } = await makeCart(container).run({ input: act });
    const { cartId } = result;
    for (const { amount, choices, dish } of order.lines) {
        await addDish(container).run({
            input: {
                ...act,
                cartId,
                choices: answersFor(shop, dish, choices),
                dishId: idOf(shop.dishIds, dish),
                key: `${order.key}:${dish}`,
                pieces: amount,
            },
        });
    }
    await addPackages(shop, order, act, cartId);
    await setDetails(container).run({
        input: {
            ...act,
            cartId,
            details: {
                email: contact.email ?? '',
                firstName: contact.firstName,
                lastName: contact.lastName,
                method: order.method,
                note: order.note ?? '',
                phone: contact.phone,
                pickup,
                way,
            },
            key: `${order.key}:details`,
        },
    });
    for (const code of order.coupons ?? []) {
        await addCoupon(container).run({
            input: { ...act, cartId, code, key: `${order.key}:${code}` },
        });
    }
    if (order.points !== undefined) {
        await setPoints(container).run({
            input: {
                ...act,
                cartId,
                key: `${order.key}:points`,
                points: order.points,
            },
        });
    }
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
        method: order.method,
        orderPass: null,
        origin: { detail: '', source: order.source },
        overTheLimit: false,
        pickup,
        pickupConfirmed: true,
        way,
    });
    if (order.method !== null) {
        await pay(container, orderId);
    }
    return orderId;
}

async function pay(container: MedusaContainer, orderId: string): Promise<void> {
    const [attempt] = await readAttempts(container, orderId);
    const answer = await fetch(
        new URL(
            `/pay/${attempt?.mollie_id ?? ''}`,
            readEnvironment().MOLLIE_API_ENDPOINT,
        ),
        {
            body: new URLSearchParams({ choice: 'paid' }),
            method: 'POST',
            redirect: 'manual',
        },
    );
    if (answer.status >= 400) {
        throw new Error(`The pretend Mollie refused: ${answer.status}.`);
    }
    await askMollie(container, orderId);
}

async function bringToState(
    { container, owner }: Shop,
    order: Order,
    orderId: string,
): Promise<void> {
    const pickupAt = dateOf(order.pickupAt);
    const act = (step: string) => ({
        actor: actorOf(owner),
        channel: Channel.Dashboard,
        key: `${order.key}:${step}`,
        orderId,
    });
    if (order.state === OrderState.Received) {
        return;
    }
    if (order.state === OrderState.Cancelled) {
        await startCancel(container, {
            ...act('cancel'),
            cause: CancelCause.Customer,
            reason: 'Klant vergiste zich in de dag',
        });
        return;
    }
    await atMoment(notLater(addMinutes(pickupAt, -MINUTES_TO_PREPARE)), () =>
        startPreparing(container).run({ input: act('prepare') }),
    );
    if (order.state === OrderState.Preparing) {
        return;
    }
    await atMoment(notLater(addMinutes(pickupAt, -MINUTES_TO_WAIT)), () =>
        makeReady(container).run({ input: act('ready') }),
    );
    if (order.state === OrderState.PickedUp) {
        await atMoment(pickupAt, () => handOver(container, act('hand-over')));
    }
    if (order.state === OrderState.NotPickedUp) {
        await atMoment(addMinutes(pickupAt, MINUTES_AFTER_PICKUP), () =>
            notPickedUp(container, act('not-picked-up')),
        );
    }
}

async function givePoints({
    container,
    customerIds,
    owner,
}: Shop): Promise<void> {
    await container.resolve<PointsService>(POINTS_MODULE).createPointsEntries(
        customers.flatMap(({ key: customer, points }) =>
            points.map((gift, turn) => ({
                cause: PointsCause.Correction,
                customer_id: idOf(customerIds, customer),
                expires_at: gift.expiresAt && dateOf(gift.expiresAt),
                key: `seed:${customer}:${turn}`,
                kind: PointsKind.Manual,
                person: owner.id,
                points: gift.points,
                reason: gift.reason,
                state: PointsState.Final,
            })),
        ),
    );
}

export async function makeOrders(shop: Shop): Promise<void> {
    await givePoints(shop);
    const { slotMinutes } = await readSettings(SettingGroup.Pickup);
    const service = shop.container.resolve<OrdersService>(ORDERS_MODULE);
    for (const order of orders) {
        const orderId = await atMoment(notLater(dateOf(order.placedAt)), () =>
            place(shop, order, slotMinutes),
        );
        if (order.oldNumber !== undefined) {
            const { id } = await readRecord(service, orderId);
            await service.updateOrderRecords({
                id,
                visible_number: order.oldNumber,
            });
        }
        await bringToState(shop, order, orderId);
    }
}
