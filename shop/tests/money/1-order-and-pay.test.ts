import { Modules } from '@medusajs/framework/utils';
import { updateProductVariantsWorkflow } from '@medusajs/medusa/core-flows';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    OrderState,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { changeWayOfPaying } from '../../apps/medusa/src/workflows/payments/change-way-of-paying.ts';
import { retryPayment } from '../../apps/medusa/src/workflows/payments/retry-payment.ts';
import { readOrder } from '../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import { PaymentChoice } from '../../infra/local/mollie/store.ts';
import type { TestMollie } from './mollie.ts';
import { startMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish, TestOrder } from './shop.ts';
import { together, waitFor } from './together.ts';
import {
    readAlerts,
    readMessages,
    readPayments,
    readRefunds,
} from './watch.ts';

const DISH_CENTS = 1950;

const byCustomer = () => ({
    actor: { kind: ActorKind.Guest },
    channel: Channel.Site,
    key: crypto.randomUUID(),
});

let shop: MoneyShop<TestMollie>;
let dish: TestDish;
let checked: string[] = [];

async function newOrder(): Promise<TestOrder> {
    const order = await shop.order({ dishes: [{ dishId: dish.id }] });
    checked.push(order.orderId);
    return order;
}

function payAddressOf({ payAddress }: Pick<TestOrder, 'payAddress'>): string {
    if (payAddress === null) {
        throw new Error('This order has no address to pay at.');
    }
    return payAddress;
}

function waitForState(orderId: string, state: OrderState) {
    return waitFor(
        `The state "${state}"`,
        () => shop.readState(orderId),
        (now) => now === state,
    );
}

function payAgain(orderId: string) {
    return retryPayment(shop.scope, {
        ...byCustomer(),
        cardToken: null,
        method: PayMethod.Ideal,
        orderId,
    });
}

beforeAll(async () => {
    shop = await startMoneyShop();
    dish = await shop.newDish({ priceCents: DISH_CENTS });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('money check 1: order first, then pay', () => {
    it('scenario 9: an order keeps its price and name', async () => {
        const own = await shop.newDish({ priceCents: DISH_CENTS });
        const { orderId } = await shop.order(
            { dishes: [{ dishId: own.id, pieces: 2 }] },
            WayToPay.Cash,
        );
        checked.push(orderId);
        const before = await readOrder(shop.scope, orderId);
        await shop.scope
            .resolve(Modules.PRODUCT)
            .updateProducts(own.id, { title: 'Heel anders' });
        await updateProductVariantsWorkflow(shop.scope).run({
            input: {
                selector: { id: own.variantId },
                update: { prices: [{ amount: 99, currency_code: 'eur' }] },
            },
        });
        const after = await readOrder(shop.scope, orderId);
        expect(after.lines.map(({ name }) => name)).toEqual(
            before.lines.map(({ name }) => name),
        );
        expect(after.amounts.total).toEqual(before.amounts.total);
        expect(after.amounts.total.netCents).toBe(2 * DISH_CENTS);
    });

    it('scenario 10: two presses give one order and one payment', async () => {
        const cartId = await shop.newCart({ dishes: [{ dishId: dish.id }] });
        const input = await shop.readOrderInput(cartId, WayToPay.Online);
        const { done } = await together([
            () => shop.place(input),
            () => shop.place(input),
        ]);
        const [first, second] = done;
        expect(second).toEqual(first);
        const orderId = first?.orderId ?? '';
        checked.push(orderId);
        expect(await readPayments(shop, orderId)).toHaveLength(1);
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
    });

    it('a payment that fails leaves the order open to pay again', async () => {
        const { orderId } = await newOrder();
        const failed = await shop.answerPayment(orderId, PaymentChoice.Failed);
        await shop.sendMessage(failed);
        await waitFor(
            'The failed payment',
            () => readPayments(shop, orderId),
            ([attempt]) => attempt?.state === PaymentState.Failed,
        );
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
        expect(
            await readMessages(shop, orderId, MessageKind.PaymentFailed),
        ).toHaveLength(1);
        expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);

        await payAgain(orderId);
        await shop.pay(orderId);
        await waitForState(orderId, OrderState.Received);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: DISH_CENTS,
        });
        expect(await readPayments(shop, orderId)).toHaveLength(2);
    });

    it('scenario 14: paid online after choosing the shop', async () => {
        const first = await newOrder();
        const { orderId } = first;
        const { mollie_id: oldId } = await shop.newestPayment(orderId);
        await changeWayOfPaying(shop.scope, {
            ...byCustomer(),
            orderId,
            way: WayToPay.Cash,
        });
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);

        await shop.mollie.answer(payAddressOf(first), PaymentChoice.Paid);
        await shop.sendMessage(oldId);
        await waitFor(
            'The online payment',
            () => shop.checkMoney(orderId),
            ({ paidCents }) => paidCents === DISH_CENTS,
        );
        const order = await readOrder(shop.scope, orderId);
        expect(order.state).toBe(OrderState.Received);
        expect(order.toCollectCents).toBe(0);
        expect(
            await readAlerts(shop, orderId, AlertKind.PaidOnlineAfterAll),
        ).toHaveLength(1);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });
});
