import { Modules } from '@medusajs/framework/utils';
import { addToCartWorkflow } from '@medusajs/medusa/core-flows';
import { expireHolds } from '@minomarkt/medusa/src/jobs/expire-holds';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { againWhenShort } from '@minomarkt/medusa/src/workflows/cart/again-when-short';
import { changeLine } from '@minomarkt/medusa/src/workflows/cart/change-line';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { changeOrder } from '@minomarkt/medusa/src/workflows/orders/change-order';
import { enterOrder } from '@minomarkt/medusa/src/workflows/orders/enter-order';
import type { OrderCartInput } from '@minomarkt/medusa/src/workflows/place/check-before-order';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    readFreePieces,
    readStockItems,
} from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import {
    BookingState,
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import { changeDishes, prepareChange, type WantedChange } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish, TestOrder } from './shop.ts';
import { together, waitFor } from './together.ts';
import { letTimePass } from './watch.ts';

const PEOPLE = 50;
const CARTS_AT_ONCE = 5;
const DISH_CENTS = 1950;
const USUAL_PLACES = 5;
const HOLD_IS_OVER = 16;
const LONG_TEST = 600_000;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let ordered: TestDish;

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

function soldOut(
    { id }: Pick<TestDish, 'id'>,
    name: unknown = expect.stringMatching(/^gerecht-/),
    left = 0,
) {
    return {
        code: ProblemCode.NotEnoughStock,
        values: { item: { id, name }, left },
    };
}

async function changeTwoOrders(
    dish: TestDish,
    wantedFor: (lineId: string) => WantedChange,
) {
    await setPlaces(PEOPLE);
    const inputs: ChangeOrderInput[] = [];
    for (let order = 0; order < 2; order += 1) {
        const { orderId } = await shop.order(
            { dishes: [{ dishId: dish.id }] },
            WayToPay.Cash,
        );
        const [lineId = ''] = await lineIdsOf(orderId);
        const { input } = await prepareChange(
            shop,
            owner,
            orderId,
            wantedFor(lineId),
        );
        inputs.push(input);
    }
    const { done, refused } = await together(
        inputs.map((input) => () => changeOrder(shop.scope, input)),
    );
    const open = await Promise.all(
        inputs.map(async ({ orderId }) => shop.checkMoney(orderId)),
    );
    return {
        done: done.length,
        openCents: open
            .map(({ openCents }) => openCents)
            .toSorted((one, other) => one - other),
        refused,
    };
}

function add(dishId: string, choices: ChoiceAnswers = []): WantedChange {
    return { newDishes: [{ choices, dishId, pieces: 1 }] };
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
    owner = await shop.newStaff(Role.Owner);
    ordered = await shop.newDish({ priceCents: DISH_CENTS });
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
                Array.from({ length: PEOPLE - 1 }, () => ProblemCode.TimeFull),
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
            expect(refused).toEqual(
                Array.from({ length: PEOPLE - 1 }, () => soldOut(dish)),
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

    it('the owner enters the last portion twice at once', async () => {
        await setPlaces(PEOPLE);
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        const enter = () =>
            enterOrder(shop.scope, {
                ...askedBy(owner),
                contact: {
                    email: null,
                    firstName: 'Verzonnen',
                    lastName: 'Beller',
                    phone: '0600000021',
                },
                couponCode: null,
                customerId: null,
                dishes: [{ choices: [], dishId: dish.id, pieces: 1 }],
                expectedTotalCents: DISH_CENTS,
                method: null,
                note: '',
                overTheLimit: false,
                packages: [],
                pickup: shop.nextTime(),
                points: 0,
                way: WayToPay.Cash,
            });
        const { done, refused } = await together([enter, enter]);
        expect(done).toHaveLength(1);
        expect(refused).toEqual([soldOut(dish)]);
    });

    it('the end of a hold frees place and portion for the next', async () => {
        await setPlaces(1);
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        const pickup = shop.nextTime();
        const cart = { dishes: [{ dishId: dish.id }], pickup };
        const online = () => WayToPay.Online;
        const [first, second] = await fillCarts(2, () => cart, online);
        const [other] = await fillCarts(
            1,
            () => ({ dishes: [{ dishId: ordered.id }], pickup }),
            online,
        );
        if (!first || !second || !other) {
            throw new Error('Three carts are needed.');
        }
        const { orderId } = await shop.place(first);
        const { refused } = await placeTogether([second]);
        expect(refused).toEqual([soldOut(dish)]);
        const { refused: withoutPlace } = await placeTogether([other]);
        expect(withoutPlace.map(({ code }) => code)).toEqual([
            ProblemCode.TimeFull,
        ]);
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.PaymentExpired);
        expect(only((await placeTogether([second])).done)).not.toBe(orderId);
    });
});

describe('two orders that change at the same moment', () => {
    const oneOfTwo = {
        done: 1,
        openCents: [DISH_CENTS, 2 * DISH_CENTS],
    };
    it('raise the same line: one gets the last portion', async () => {
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 3 });
        expect(
            await changeTwoOrders(dish, (lineId) => ({
                lines: [{ lineId, pieces: 2 }],
            })),
        ).toEqual({ ...oneOfTwo, refused: [soldOut(dish)] });
    });

    it('add the same dish: one gets the last portion', async () => {
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        expect(await changeTwoOrders(ordered, () => add(dish.id))).toEqual({
            ...oneOfTwo,
            refused: [soldOut(dish)],
        });
    });

    it('add the same choice: one gets the last portion', async () => {
        const dish = await shop.newDish({ priceCents: DISH_CENTS });
        const group = await shop.newChoiceGroup({
            choices: [{ label: 'Truffel', stock: 1 }],
            dishId: dish.id,
        });
        const [choiceId = ''] = group.choiceIds;
        const answers = [{ choiceIds: [choiceId], groupId: group.id }];
        const { refused, ...others } = await changeTwoOrders(ordered, () =>
            add(dish.id, answers),
        );
        expect(others).toEqual(oneOfTwo);
        const anyName: unknown = expect.any(String);
        const choice = { id: choiceId, name: 'Truffel' };
        const goneBeforeTheCheck = {
            code: ProblemCode.ChoiceOff,
            values: {
                choice,
                dish: { id: dish.id, name: anyName },
                group: { id: group.id, name: anyName },
            },
        };
        expect(refused).toHaveLength(1);
        expect([
            soldOut(choice, choice.name),
            goneBeforeTheCheck,
        ]).toContainEqual(refused[0]);
    });

    it('both get a dish that may go below zero', async () => {
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        await shop.scope
            .resolve(Modules.PRODUCT)
            .updateProductVariants(dish.variantId, { allow_backorder: true });
        expect(await changeTwoOrders(ordered, () => add(dish.id))).toEqual({
            done: 2,
            openCents: [2 * DISH_CENTS, 2 * DISH_CENTS],
            refused: [],
        });
    });

    it('an order keeps its own last portion with other choices', async () => {
        const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 1 });
        const group = await shop.newChoiceGroup({
            choices: [{ label: 'Mild' }, { label: 'Pittig' }],
            dishId: dish.id,
            isRequired: true,
        });
        const [mild = '', hot = ''] = group.choiceIds;
        const { orderId } = await shop.order(
            {
                dishes: [
                    {
                        choices: [{ choiceIds: [mild], groupId: group.id }],
                        dishId: dish.id,
                    },
                ],
            },
            WayToPay.Cash,
        );
        const [lineId = ''] = await lineIdsOf(orderId);
        await changeDishes(shop, owner, orderId, {
            lines: [
                {
                    choices: [{ choiceIds: [hot], groupId: group.id }],
                    lineId,
                    pieces: 1,
                },
            ],
        });
        const { lines } = await readOrder(shop.scope, orderId);
        expect(
            lines
                .filter(({ pieces }) => pieces > 0)
                .map(({ choices }) => choices.map(({ label }) => label)),
        ).toEqual([['Pittig']]);
    });
});

describe('an order below the stock through a late payment', () => {
    const PIECES = 3;
    let dish: TestDish;
    let mild: ChoiceAnswers;
    let hot: ChoiceAnswers;

    async function portionsLeft(): Promise<number> {
        const items = await readStockItems(shop.scope, [dish.variantId]);
        const free = await readFreePieces(shop.scope, [...items.values()]);
        return [...free.values()][0] ?? 0;
    }

    async function lateOrder(): Promise<string> {
        const dishes = [{ choices: mild, dishId: dish.id, pieces: PIECES }];
        const { orderId } = await shop.order({
            dishes: [...dishes, { dishId: ordered.id }],
        });
        const { pay_address: payAddress } = await shop.newestPayment(orderId);
        const mollieId = await shop.answerPayment(orderId, PaymentChoice.Late);
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        await shop.order({ dishes }, WayToPay.Cash);
        await shop.mollie.answer(payAddress ?? '', PaymentChoice.Paid);
        await shop.sendMessage(mollieId);
        await waitFor(
            'The late payment',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
        expect(await portionsLeft()).toBe(-PIECES);
        return orderId;
    }

    async function change(
        orderId: string,
        pieces: number,
        choices?: ChoiceAnswers,
    ): Promise<void> {
        const { lines } = await readOrder(shop.scope, orderId);
        const line = lines.find(
            ({ dishId, pieces: present }) => dishId === dish.id && present > 0,
        );
        await changeDishes(shop, owner, orderId, {
            lines: [{ choices, lineId: line?.id ?? '', pieces }],
        });
    }

    async function cancel(orderId: string): Promise<void> {
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
    }

    beforeEach(async () => {
        await setPlaces(PEOPLE);
        dish = await shop.newDish({ priceCents: DISH_CENTS, stock: PIECES });
        const group = await shop.newChoiceGroup({
            choices: [{ label: 'Mild', stock: PIECES }, { label: 'Pittig' }],
            dishId: dish.id,
            isRequired: true,
        });
        const answer = (choiceId = '') => [
            { choiceIds: [choiceId], groupId: group.id },
        ];
        mild = answer(group.choiceIds[0]);
        hot = answer(group.choiceIds[1]);
    });

    it('becomes smaller, never larger, and takes other choices', async () => {
        const orderId = await lateOrder();
        await change(orderId, 2);
        expect(await portionsLeft()).toBe(-2);
        expect(await problemOf(change(orderId, 3))).toEqual(soldOut(dish));
        expect(await portionsLeft()).toBe(-2);
        await change(orderId, 2, hot);
        expect(await portionsLeft()).toBe(-2);
        expect((await problemOf(change(orderId, 2, mild)))?.code).toBe(
            ProblemCode.ChoiceOff,
        );
        await shop.checkMoney(orderId);
        await cancel(orderId);
        expect(await portionsLeft()).toBe(0);
    });

    it('can lose the dish, and frees nothing twice', async () => {
        const orderId = await lateOrder();
        await change(orderId, 0);
        expect(await portionsLeft()).toBe(0);
        await shop.checkMoney(orderId);
        await cancel(orderId);
        expect(await portionsLeft()).toBe(0);
    });
});

describe('a cart with more than there is', () => {
    const FREE = 2;
    let dish: TestDish;
    let cartId: string;
    let lineId: string;

    const change = (pieces: number) =>
        changeLine(shop.scope).run({
            input: { ...askedBy(owner), cartId, lineId, pieces },
        });

    beforeAll(async () => {
        await setPlaces(PEOPLE);
        dish = await shop.newDish({ priceCents: DISH_CENTS, stock: 5 });
        cartId = await shop.newCart({
            dishes: [{ dishId: dish.id, pieces: 5 }],
        });
        lineId = (await readCart(shop.scope, cartId)).lines[0]?.id ?? '';
        await shop.order(
            { dishes: [{ dishId: dish.id, pieces: 5 - FREE }] },
            WayToPay.Cash,
        );
    });

    it('may always become smaller, and not larger', async () => {
        await change(4);
        const { lines } = await readCart(shop.scope, cartId);
        expect(lines).toMatchObject([
            { dishCents: DISH_CENTS, id: lineId, pieces: 4 },
        ]);
        expect(await problemOf(change(5))).toEqual(
            soldOut(dish, undefined, FREE),
        );
    });

    it('names the dish when Medusa finds too little', async () => {
        const emptyCartId = await shop.newCart({});
        const atMedusa = () =>
            addToCartWorkflow(shop.scope).run({
                input: {
                    cart_id: emptyCartId,
                    items: [{ quantity: FREE + 1, variant_id: dish.variantId }],
                },
            });
        const ours = () =>
            addDish(shop.scope).run({
                input: {
                    ...askedBy(owner),
                    cartId: emptyCartId,
                    choices: [],
                    dishId: dish.id,
                    pieces: FREE + 1,
                },
            });
        let times = 0;
        const adding = againWhenShort<unknown>(() => {
            times += 1;
            return times === 1 ? atMedusa() : ours();
        });
        expect(await problemOf(adding)).toEqual(soldOut(dish, undefined, FREE));
        expect(times).toBe(2);
    });
});
