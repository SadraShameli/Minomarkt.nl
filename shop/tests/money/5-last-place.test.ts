import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    BookingState,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { expireHolds } from '../../apps/medusa/src/jobs/expire-holds.ts';
import { PICKUP_MODULE } from '../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../apps/medusa/src/modules/pickup/service.ts';
import type { OrderCartInput } from '../../apps/medusa/src/workflows/place/check-before-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestOrder } from './shop.ts';
import { together } from './together.ts';
import { letTimePass } from './watch.ts';

const PEOPLE = 50;
const CARTS_AT_ONCE = 5;
const DISH_CENTS = 1950;
const USUAL_PLACES = 5;
const HOLD_IS_OVER = 16;
const LONG_TEST = 600_000;

let shop: MoneyShop<PretendMollie>;

async function fillCarts(
    count: number,
    cartOf: () => NewCart,
    wayOf: (person: number) => WayToPay,
): Promise<OrderCartInput[]> {
    const inputs: OrderCartInput[] = [];
    while (inputs.length < count) {
        const from = inputs.length;
        inputs.push(
            ...(await Promise.all(
                Array.from(
                    { length: Math.min(CARTS_AT_ONCE, count - from) },
                    async (_, place) =>
                        shop.readOrderInput(
                            await shop.newCart(cartOf()),
                            wayOf(from + place),
                        ),
                ),
            )),
        );
    }
    return inputs;
}

function placeTogether(inputs: readonly OrderCartInput[]) {
    return together(inputs.map((input) => () => shop.place(input)));
}

function halfOnline(person: number): WayToPay {
    return person % 2 === 0 ? WayToPay.Online : WayToPay.Cash;
}

function only(done: readonly TestOrder[]): string {
    expect(done).toHaveLength(1);
    return done[0]?.orderId ?? '';
}

function setPlaces(ordersPerSlot: number): Promise<void> {
    return shop.changeSettings(SettingGroup.Pickup, { ordersPerSlot });
}

function bookingsAt({ day }: ChosenTime) {
    return shop.scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({ day, state: BookingState.Active });
}

async function lineIdsOf(orderId: string): Promise<string[]> {
    const order = await shop.scope
        .resolve(Modules.ORDER)
        .retrieveOrder(orderId, { relations: ['items'] });
    return (order.items ?? []).map(({ id }) => id);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
});

beforeEach(() => setPlaces(USUAL_PLACES));

afterAll(() => shop.stop());

describe('money check 5: the last one', () => {
    it(
        'scenario 18: 50 people and one free place',
        async () => {
            await setPlaces(1);
            const dish = await shop.newDish({ priceCents: DISH_CENTS });
            const pickup = shop.nextTime();
            const inputs = await fillCarts(
                PEOPLE,
                () => ({ dishes: [{ dishId: dish.id }], pickup }),
                halfOnline,
            );
            const { done, refused } = await placeTogether(inputs);
            const orderId = only(done);
            expect(refused.map(({ code }) => code)).toEqual(
                Array(PEOPLE - 1).fill(ProblemCode.TimeFull),
            );
            const bookings = await bookingsAt(pickup);
            expect(bookings.map((booking) => booking.order_id)).toEqual([
                orderId,
            ]);
            await shop.checkMoney(orderId);
        },
        LONG_TEST,
    );

    it(
        '50 people and one last portion',
        async () => {
            await setPlaces(PEOPLE);
            const dish = await shop.newDish({
                priceCents: DISH_CENTS,
                stock: 1,
            });
            const inputs = await fillCarts(
                PEOPLE,
                () => ({ dishes: [{ dishId: dish.id }] }),
                halfOnline,
            );
            const { done, refused } = await placeTogether(inputs);
            const orderId = only(done);
            expect(refused.map(({ code }) => code)).toEqual(
                Array(PEOPLE - 1).fill(ProblemCode.NotEnoughStock),
            );
            const [reservation, ...others] = await shop.scope
                .resolve(Modules.INVENTORY)
                .listReservationItems({
                    line_item_id: await lineIdsOf(orderId),
                });
            expect(Number(reservation?.quantity)).toBe(1);
            expect(others).toEqual([]);
        },
        LONG_TEST,
    );

    it('the end of a hold frees place and portion for the next', async () => {
        await setPlaces(1);
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        const pickup = shop.nextTime();
        const cart = { dishes: [{ dishId: dish.id }], pickup };
        const [first, second] = await fillCarts(
            2,
            () => cart,
            () => WayToPay.Online,
        );
        if (!first || !second) {
            throw new Error('Two carts are needed.');
        }
        const { orderId } = await shop.place(first);
        const { refused } = await placeTogether([second]);
        expect(refused.map(({ code }) => code)).toEqual([ProblemCode.TimeFull]);
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.PaymentExpired);
        expect(only((await placeTogether([second])).done)).not.toBe(orderId);
    });
});
