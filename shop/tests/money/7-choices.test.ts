import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { CHOICES_MODULE } from '../../apps/medusa/src/modules/choices/index.ts';
import type { ChoicesService } from '../../apps/medusa/src/modules/choices/service.ts';
import { readRecord } from '../../apps/medusa/src/modules/orders/history.ts';
import { ORDERS_MODULE } from '../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../apps/medusa/src/modules/orders/service.ts';
import { orderAgain } from '../../apps/medusa/src/workflows/account/order-again.ts';
import { addDish } from '../../apps/medusa/src/workflows/cart/add-dish.ts';
import { readCart } from '../../apps/medusa/src/workflows/cart/read-cart.ts';
import { handOver } from '../../apps/medusa/src/workflows/orders/hand-over.ts';
import { makeReady } from '../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../apps/medusa/src/workflows/orders/start-preparing.ts';
import { previewRefund } from '../../apps/medusa/src/workflows/refunds/preview-refund.ts';
import { refundOrder } from '../../apps/medusa/src/workflows/refunds/refund-order.ts';
import { readOrder } from '../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import {
    readFreePieces,
    readStockItems,
} from '../../apps/medusa/src/workflows/stock/stock-levels.ts';
import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import { changeDishes } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish } from './shop.ts';

const DISH_CENTS = 1000;
const MENU_CENTS = 300;
const TRUFFLE_CENTS = 75;
const STOCK = 3;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;
let menuId: string;
let truffleId: string;
let onlyDish: ChoiceAnswers;
let answers: ChoiceAnswers;
let truffleWithoutMenu: ChoiceAnswers;

const customer = () => ({
    actor: { kind: ActorKind.Guest },
    channel: Channel.Site,
    key: crypto.randomUUID(),
});

async function truffleLeft(): Promise<number> {
    const [choice] = await shop.scope
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listChoices({ id: truffleId });
    const variantId = choice?.variant_id ?? '';
    const item = (await readStockItems(shop.scope, [variantId])).get(variantId);
    if (!item) {
        throw new Error('The choice has no stock.');
    }
    const free = await readFreePieces(shop.scope, [item]);
    return [...free.values()][0] ?? 0;
}

async function pickUp(orderId: string): Promise<void> {
    const step = () => ({ ...askedBy(owner), orderId });
    await startPreparing(shop.scope).run({ input: step() });
    await makeReady(shop.scope).run({ input: step() });
    await handOver(shop.scope, step());
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
    const size = await shop.newChoiceGroup({
        choices: [
            { label: 'Alleen het gerecht' },
            { label: 'Als menu', priceCents: MENU_CENTS },
        ],
        dishId: dish.id,
        isRequired: true,
    });
    menuId = size.choiceIds[1] ?? '';
    const sauce = await shop.newChoiceGroup({
        choices: [
            { label: 'Truffel', priceCents: TRUFFLE_CENTS, stock: STOCK },
        ],
        dishId: dish.id,
        shownWhen: { choiceIds: [menuId], groupId: size.id },
    });
    truffleId = sauce.choiceIds[0] ?? '';
    const truffle = { choiceIds: [truffleId], groupId: sauce.id };
    answers = [{ choiceIds: [menuId], groupId: size.id }, truffle];
    onlyDish = [{ choiceIds: [size.choiceIds[0] ?? ''], groupId: size.id }];
    truffleWithoutMenu = [...onlyDish, truffle];
});

afterAll(() => shop.stop());

describe('money check 7: choices with a condition, stock and a price', () => {
    it('refuses what is required and never sells a hidden choice', async () => {
        const cartId = await shop.newCart({});
        const add = (choices: ChoiceAnswers) =>
            addDish(shop.scope).run({
                input: {
                    ...customer(),
                    cartId,
                    choices,
                    dishId: dish.id,
                    pieces: 1,
                },
            });
        expect((await problemOf(add([])))?.code).toBe(
            ProblemCode.ChoiceRequired,
        );
        await problemOf(add(truffleWithoutMenu));
        const { lines } = await readCart(shop.scope, cartId);
        const sold = lines.flatMap(({ choices }) =>
            choices.map(({ choiceId }) => choiceId),
        );
        expect(sold).not.toContain(truffleId);
    });

    it('sells no more of a choice than there is', async () => {
        const cartId = await shop.newCart({});
        const problem = await problemOf(
            addDish(shop.scope).run({
                input: {
                    ...customer(),
                    cartId,
                    choices: answers,
                    dishId: dish.id,
                    pieces: STOCK + 1,
                },
            }),
        );
        expect(problem?.code).toBe(ProblemCode.NotEnoughStock);
    });

    it('keeps them through pickup, refund and ordering again', async () => {
        const cart = {
            dishes: [{ choices: answers, dishId: dish.id, pieces: 2 }],
        };
        const pieceCents = DISH_CENTS + MENU_CENTS + TRUFFLE_CENTS;
        const { orderId } = await shop.order(cart, WayToPay.Cash);
        expect(await truffleLeft()).toBe(STOCK - 2);
        expect((await shop.checkMoney(orderId)).openCents).toBe(2 * pieceCents);
        await pickUp(orderId);
        expect(await truffleLeft()).toBe(STOCK - 2);

        const { lines } = await readOrder(shop.scope, orderId);
        const target = {
            lines: [{ lineId: lines[0]?.id ?? '', pieces: 1 }],
            what: RefundWhat.Lines,
        };
        const preview = await previewRefund(shop.scope, { orderId, target });
        expect(preview.amountCents).toBe(pieceCents);
        expect(
            preview.stockQuestions.map(({ choiceId, pieces }) => ({
                choiceId,
                pieces,
            })),
        ).toEqual([{ choiceId: truffleId, pieces: 1 }]);
        await refundOrder(shop.scope, {
            ...askedBy(owner),
            orderId,
            previewKey: preview.key,
            reason: 'Verzonnen',
            stock: preview.stockQuestions.map(({ choiceId, lineId }) => ({
                backInStock: true,
                choiceId,
                lineId,
            })),
            target,
        });
        expect(await truffleLeft()).toBe(STOCK - 1);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: pieceCents,
            openCents: 0,
        });
        expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);

        const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
        const record = await readRecord(orders, orderId);
        const { again, cart: view } = await orderAgain(shop.scope, {
            actor: { kind: ActorKind.Guest },
            asked: {
                customerId: null,
                key: record.access_key,
                number: String(record.visible_number),
            },
            input: {
                cartId: null,
                fromLink: false,
                key: crypto.randomUUID(),
            },
        });
        expect(again.skipped).toEqual([]);
        const [line] = (await readCart(shop.scope, view.id)).lines;
        expect(line?.pieces).toBe(2);
        expect(line?.choices.map(({ choiceId }) => choiceId)).toEqual([
            menuId,
            truffleId,
        ]);
    });

    it('keeps them through a change, and frees what goes away', async () => {
        const other = await shop.newDish({ priceCents: DISH_CENTS });
        const left = await truffleLeft();
        const pieceCents = DISH_CENTS + MENU_CENTS + TRUFFLE_CENTS;
        const { orderId } = await shop.order(
            { dishes: [{ choices: answers, dishId: dish.id }] },
            WayToPay.Cash,
        );
        expect(await truffleLeft()).toBe(left - 1);
        await changeDishes(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: other.id, pieces: 1 }],
        });
        const { lines } = await readOrder(shop.scope, orderId);
        expect(lines[0]?.choices.map(({ choiceId }) => choiceId)).toEqual([
            menuId,
            truffleId,
        ]);
        expect(await truffleLeft()).toBe(left - 1);
        expect((await shop.checkMoney(orderId)).openCents).toBe(
            pieceCents + DISH_CENTS,
        );
        await changeDishes(shop, owner, orderId, {
            lines: [
                { choices: onlyDish, lineId: lines[0]?.id ?? '', pieces: 1 },
            ],
        });
        expect(await truffleLeft()).toBe(left);
        expect((await shop.checkMoney(orderId)).openCents).toBe(2 * DISH_CENTS);
    });
});
