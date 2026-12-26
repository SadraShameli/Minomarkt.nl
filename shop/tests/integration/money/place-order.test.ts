import { randomUUID } from 'node:crypto';

import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { completeCartWorkflow } from '@medusajs/medusa/core-flows';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PayMethod,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { repairOrders } from '../../../apps/medusa/src/jobs/repair-orders.ts';
import { withCartLock } from '../../../apps/medusa/src/lib/locks.ts';
import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { TimeRule } from '../../../apps/medusa/src/modules/pickup/times.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import {
    hashOrderPass,
    saveOrderPass,
} from '../../../apps/medusa/src/modules/system/order-pass.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { readSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import loadCatalogue from '../../../apps/medusa/src/start-data/020-catalogue.ts';
import { addDish } from '../../../apps/medusa/src/workflows/cart/add-dish.ts';
import { calculateCart } from '../../../apps/medusa/src/workflows/cart/apply-amounts.ts';
import { makeCart } from '../../../apps/medusa/src/workflows/cart/make-cart.ts';
import { readCart } from '../../../apps/medusa/src/workflows/cart/read-cart.ts';
import { setDetails } from '../../../apps/medusa/src/workflows/cart/set-details.ts';
import {
    checkBeforeOrder,
    checkTotal,
    type OrderCartInput,
} from '../../../apps/medusa/src/workflows/place/check-before-order.ts';
import { openPaymentSession } from '../../../apps/medusa/src/workflows/place/payment-session.ts';
import { placeOrder } from '../../../apps/medusa/src/workflows/place/place-order.ts';
import { savePlacing } from '../../../apps/medusa/src/workflows/place/placing.ts';
import { type StartedShop, startShop } from '../start.ts';

const PASS = 'verzonnen-code';
const PEOPLE_AT_ONCE = 10;

const stopBeforeOurRecord = createWorkflow(
    'stop-before-our-record',
    (input: WorkflowData<OrderCartInput>) => {
        const orderId = withCartLock(input.cartId, () => {
            const checked = checkBeforeOrder(input);
            const placing = checkTotal({ checked, input });
            savePlacing({ cartId: input.cartId, placing });
            openPaymentSession(
                transform({ input, placing }, (data) => ({
                    cartId: data.input.cartId,
                    paysOnline: data.placing.paysOnline,
                })),
            );
            return completeCartWorkflow.runAsStep({
                input: { id: input.cartId },
            }).id;
        });
        return new WorkflowResponse(orderId);
    },
);

let shop: StartedShop;
let orders: OrdersService;
let pickup: PickupService;
let dishId: string;
let times = 0;

function nextTime() {
    times += 1;
    return {
        day: addDays(dayOf(new Date()), (times % 5) + 1),
        start: `${13 + (times % 7)}:00`,
        end: `${13 + (times % 7)}:15`,
    };
}

function guest() {
    return {
        actor: { kind: ActorKind.Guest },
        channel: Channel.Site,
        key: randomUUID(),
    };
}

async function newCart(pickupTime = nextTime()): Promise<string> {
    const { result } = await makeCart(shop.scope).run({ input: guest() });
    const { cartId } = result;
    await addDish(shop.scope).run({
        input: { ...guest(), cartId, dishId, pieces: 2, choices: [] },
    });
    await setDetails(shop.scope).run({
        input: {
            ...guest(),
            cartId,
            details: {
                firstName: 'Anna',
                phone: '0612345678',
                email: 'anna@example.test',
                note: 'Graag warm',
                pickup: pickupTime,
            },
        },
    });
    return cartId;
}

async function inputFor(
    cartId: string,
    changes: Partial<OrderCartInput> = {},
): Promise<OrderCartInput> {
    const cart = await readCart(shop.scope, cartId);
    const { amounts } = await calculateCart(shop.scope, cart);
    return {
        ...guest(),
        cartId,
        expectedTotalCents: amounts.total.netCents,
        agreedChanges: [],
        pickup: cart.notes.pickup ?? nextTime(),
        pickupConfirmed: true,
        way: WayToPay.Cash,
        method: null,
        orderPass: null,
        overTheLimit: false,
        origin: { source: 'direct', detail: '' },
        measuring: null,
        ...changes,
    };
}

async function place(input: OrderCartInput) {
    return (await placeOrder(shop.scope).run({ input })).result;
}

async function answerOf(input: OrderCartInput): Promise<string | undefined> {
    try {
        await place(input);
    } catch (error) {
        return readProblem(error)?.code;
    }
    return 'placed';
}

async function recordOf(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    return record;
}

async function fill(chosen: ReturnType<typeof nextTime>, left = 0) {
    const rules = {
        pickup: await readSettings(SettingGroup.Pickup),
        hours: await readSettings(SettingGroup.Hours),
    };
    for (let at = left; at < rules.pickup.ordersPerSlot; at += 1) {
        await pickup.take(shop.scope, {
            ...rules,
            owner: { cartId: `cart_${randomUUID()}` },
            wanted: { rule: TimeRule.Offered, chosen, onlyDay: null },
            holdUntil: null,
            mayGoOver: null,
        });
    }
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    await loadCatalogue({ container: shop.scope, args: [] });
    const [dish] = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProducts({ status: 'published' }, { take: 1 });
    dishId = dish?.id ?? '';
    const taxes = shop.scope.resolve(Modules.TAX);
    const [low] = await taxes.listTaxRates({ code: VatClass.Low });
    await taxes.createTaxRateRules({
        tax_rate_id: low?.id ?? '',
        reference: 'product',
        reference_id: dishId,
    });
});

afterAll(() => shop.stop());

describe('placing an order', () => {
    it('gives one order when the button is pressed twice', async () => {
        const input = await inputFor(await newCart(), {
            way: WayToPay.Online,
            method: PayMethod.Ideal,
        });
        const [first, second] = await Promise.all([place(input), place(input)]);
        expect(second).toEqual(first);
        expect(first.mustStartPayment).toBe(true);
        const record = await recordOf(first.orderId);
        expect(record?.state).toBe(OrderState.WaitingForPayment);
        expect(record?.hold_until).not.toBeNull();
    });

    it('receives an order for the shop at once, for good', async () => {
        const answer = await place(await inputFor(await newCart()));
        expect(answer).toMatchObject({
            mustStartPayment: false,
            payAddress: null,
        });
        expect((await recordOf(answer.orderId))?.state).toBe(
            OrderState.Received,
        );
        const [booking] = await pickup.listPickupBookings({
            order_id: answer.orderId,
        });
        expect(booking?.hold_until).toBeNull();
        const order = await shop.scope
            .resolve(Modules.ORDER)
            .retrieveOrder(answer.orderId, { select: ['id', 'metadata'] });
        expect(order.metadata).toBeNull();
        const notes = await orders.listOrderNotes({ order_id: answer.orderId });
        expect(notes.map(({ text }) => text)).toEqual(['Graag warm']);
    });

    it('refuses another total and leaves the cart open', async () => {
        const input = await inputFor(await newCart());
        const lower = input.expectedTotalCents - 1;
        expect(await answerOf({ ...input, expectedTotalCents: lower })).toBe(
            ProblemCode.TotalChanged,
        );
        expect(await answerOf(input)).toBe('placed');
    });

    it('gives the last place to one of many', async () => {
        const chosen = nextTime();
        await fill(chosen, 1);
        const inputs = await Promise.all(
            Array.from({ length: PEOPLE_AT_ONCE }, async () =>
                inputFor(await newCart(chosen)),
            ),
        );
        const answers = await Promise.all(inputs.map(answerOf));
        expect(answers.filter((answer) => answer === 'placed')).toHaveLength(1);
        expect(
            answers.filter((answer) => answer === ProblemCode.TimeFull),
        ).toHaveLength(PEOPLE_AT_ONCE - 1);
    });
});

describe('an order after a crash', () => {
    async function crashed(input: OrderCartInput): Promise<string> {
        const { result } = await stopBeforeOurRecord(shop.scope).run({ input });
        await shop.scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)('order')
            .where({ id: result })
            .update({ created_at: subMinutes(new Date(), 6) });
        return result;
    }

    it('is finished once, over the limit when its place is gone', async () => {
        const chosen = nextTime();
        const kept = await inputFor(await newCart());
        const lost = await inputFor(await newCart(chosen));
        const keptId = await crashed(kept);
        const lostId = await crashed(lost);
        await pickup.free(shop.scope, { cartId: lost.cartId });
        await fill(chosen);
        expect(await answerOf(kept)).toBe(ProblemCode.Busy);
        expect(await repairOrders(shop.scope)).toEqual({ repaired: 2 });
        expect(await repairOrders(shop.scope)).toEqual({ repaired: 0 });
        for (const [orderId, isOver] of [
            [keptId, false],
            [lostId, true],
        ] as const) {
            expect((await recordOf(orderId))?.state).toBe(OrderState.Received);
            const places = await pickup.listPickupBookings({
                order_id: orderId,
                state: 'active',
            });
            expect(places.map(({ over_limit }) => over_limit)).toEqual([
                isOver,
            ]);
        }
        expect((await place(kept)).orderId).toBe(keptId);
    });
});

describe('while ordering is off', () => {
    it('takes one order with a pass, and those of the owner', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const setting = await system.createSettings({
            group: SettingGroup.Ordering,
            content: { enabled: false },
        });
        try {
            const inputs = await Promise.all(
                [1, 2].map(async () =>
                    inputFor(await newCart(), { orderPass: PASS }),
                ),
            );
            const owner = await inputFor(await newCart(), {
                actor: {
                    kind: ActorKind.Staff,
                    staffId: 'staff_invented',
                    name: 'Eigenaar',
                    role: Role.Owner,
                },
                channel: Channel.Dashboard,
            });
            const without = await inputFor(await newCart());
            await saveOrderPass(shop.scope, {
                codeHash: hashOrderPass(PASS),
                staffId: 'staff_invented',
            });
            expect(await answerOf(without)).toBe(ProblemCode.OrderingOff);
            expect((await Promise.all(inputs.map(answerOf))).toSorted()).toEqual(
                [ProblemCode.OrderingOff, 'placed'],
            );
            expect(await answerOf(owner)).toBe('placed');
        } finally {
            await system.deleteSettings(setting.id);
        }
    });
});
