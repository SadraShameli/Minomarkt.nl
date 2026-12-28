import { Modules } from '@medusajs/framework/utils';
import { repairOrders } from '@minomarkt/medusa/src/jobs/repair-orders';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import {
    hashOrderPass,
    saveOrderPass,
} from '@minomarkt/medusa/src/modules/system/order-pass';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import type { OrderCartInput } from '@minomarkt/medusa/src/workflows/place/check-before-order';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { makeDish } from '../cart/cart-shop.ts';
import { type StartedShop, startShop } from '../start.ts';
import { crashOrder } from './crashed-order.ts';
import { fillTime, inputFor, newCart, nextTime, place } from './ordering.ts';

const PASS = 'verzonnen-code';
const PEOPLE_AT_ONCE = 10;

let shop: StartedShop;
let orders: OrdersService;
let pickup: PickupService;
let dishId: string;

async function answerOf(input: OrderCartInput): Promise<string | undefined> {
    try {
        await place(shop.scope, input);
    } catch (error) {
        return readProblem(error)?.code;
    }
    return 'placed';
}

async function recordOf(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    return record;
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    dishId = (await makeDish(shop.scope, 'Soep', 5.5)).productId;
});

afterAll(() => shop.stop());

describe('placing an order', () => {
    it('gives one order when the button is pressed twice', async () => {
        const input = await inputFor(
            shop.scope,
            await newCart(shop.scope, dishId),
            {
                way: WayToPay.Online,
                method: PayMethod.Ideal,
            },
        );
        const [first, second] = await Promise.all([
            place(shop.scope, input),
            place(shop.scope, input),
        ]);
        expect(second).toEqual(first);
        expect(first.mustStartPayment).toBe(true);
        const record = await recordOf(first.orderId);
        expect(record?.state).toBe(OrderState.WaitingForPayment);
        expect(record?.hold_until).not.toBeNull();
    });

    it('starts no payment when the same cart comes back with cash', async () => {
        const input = await inputFor(
            shop.scope,
            await newCart(shop.scope, dishId),
            { way: WayToPay.Online, method: PayMethod.Ideal },
        );
        const first = await place(shop.scope, input);
        const again = await place(shop.scope, {
            ...input,
            method: null,
            way: WayToPay.Cash,
        });
        expect(again).toEqual({ ...first, mustStartPayment: false });
    });

    it('receives an order for the shop at once, for good', async () => {
        const answer = await place(
            shop.scope,
            await inputFor(shop.scope, await newCart(shop.scope, dishId)),
        );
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
        const input = await inputFor(
            shop.scope,
            await newCart(shop.scope, dishId),
        );
        const lower = input.expectedTotalCents - 1;
        expect(await answerOf({ ...input, expectedTotalCents: lower })).toBe(
            ProblemCode.TotalChanged,
        );
        expect(await answerOf(input)).toBe('placed');
    });

    it('gives the last place to one of many', async () => {
        const chosen = nextTime();
        await fillTime(shop.scope, chosen, 1);
        const inputs = await Promise.all(
            Array.from({ length: PEOPLE_AT_ONCE }, async () =>
                inputFor(shop.scope, await newCart(shop.scope, dishId, chosen)),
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
    it('is finished once, over the limit when its place is gone', async () => {
        const chosen = nextTime();
        const kept = await inputFor(
            shop.scope,
            await newCart(shop.scope, dishId),
        );
        const lost = await inputFor(
            shop.scope,
            await newCart(shop.scope, dishId, chosen),
        );
        const keptId = await crashOrder(shop.scope, kept);
        const lostId = await crashOrder(shop.scope, lost);
        await pickup.free(shop.scope, { cartId: lost.cartId });
        await fillTime(shop.scope, chosen);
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
        expect((await place(shop.scope, kept)).orderId).toBe(keptId);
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
                    inputFor(shop.scope, await newCart(shop.scope, dishId), {
                        orderPass: PASS,
                    }),
                ),
            );
            const owner = await inputFor(
                shop.scope,
                await newCart(shop.scope, dishId),
                {
                    actor: {
                        kind: ActorKind.Staff,
                        staffId: 'staff_invented',
                        name: 'Eigenaar',
                        role: Role.Owner,
                    },
                    channel: Channel.Dashboard,
                },
            );
            const without = await inputFor(
                shop.scope,
                await newCart(shop.scope, dishId),
            );
            await saveOrderPass(shop.scope, {
                codeHash: hashOrderPass(PASS),
                staffId: 'staff_invented',
            });
            expect(await answerOf(without)).toBe(ProblemCode.OrderingOff);
            expect(new Set(await Promise.all(inputs.map(answerOf)))).toEqual(
                new Set([ProblemCode.OrderingOff, 'placed']),
            );
            expect(await answerOf(owner)).toBe('placed');
        } finally {
            await system.deleteSettings(setting.id);
        }
    });
});
