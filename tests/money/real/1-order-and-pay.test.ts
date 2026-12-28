import { Modules } from '@medusajs/framework/utils';
import { updateProductVariantsWorkflow } from '@medusajs/medusa/core-flows';
import { expireHolds } from '@minomarkt/medusa/src/jobs/expire-holds';
import { changeWayOfPaying } from '@minomarkt/medusa/src/workflows/payments/change-way-of-paying';
import { retryPayment } from '@minomarkt/medusa/src/workflows/payments/retry-payment';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    OrderState,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { RealMollie } from '../mollie.ts';
import { startMoneyShop } from '../setup.ts';
import type { MoneyShop, TestDish, TestOrder } from '../shop.ts';
import { together, waitFor } from '../together.ts';
import {
    letTimePass,
    readMessages,
    readPayments,
    readRefunds,
    waitForAlert,
    waitForMoney,
} from '../watch.ts';

const DISH_CENTS = 1950;
const ODD_CENTS = 1995;
const HOLD_IS_OVER = 16;

const byCustomer = () => ({
    actor: { kind: ActorKind.Guest },
    channel: Channel.Site,
    key: crypto.randomUUID(),
});

let shop: MoneyShop<RealMollie>;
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

async function payAgain(orderId: string) {
    const { openCents } = await readOrderMoney(shop.scope, orderId);
    return retryPayment(shop.scope, {
        ...byCustomer(),
        cardToken: null,
        expectedOpenCents: openCents,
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
        const orderId = first?.orderId ?? '';
        expect(second?.orderId).toBe(orderId);
        const addresses = done.flatMap(({ payAddress }) => payAddress ?? []);
        expect(new Set(addresses).size).toBe(1);
        checked.push(orderId);
        expect(await readPayments(shop, orderId)).toHaveLength(1);
        expect(await shop.readState(orderId)).toBe(
            OrderState.WaitingForPayment,
        );
    });

    it('three messages of one payment count once', async () => {
        const { orderId } = await newOrder();
        const mollieId = await shop.answerPayment(orderId, PaymentChoice.Paid);
        await shop.sendMessage(mollieId, 3);
        await waitForState(orderId, OrderState.Received);
        await shop.sendMessage(mollieId);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            openCents: 0,
            paidCents: DISH_CENTS,
        });
        expect(await shop.readLedger(orderId)).toMatchObject([
            { kind: AmountRowKind.Sale, netCents: DISH_CENTS },
        ]);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderConfirmed),
        ).toHaveLength(1);
        expect(await shop.mollie.read(mollieId)).toEqual({
            amountCents: DISH_CENTS,
            refundedCents: 0,
            status: PaymentState.Paid,
        });
    });

    it('asks Mollie for the total of the order, to the cent', async () => {
        const odd = await shop.newDish({ priceCents: ODD_CENTS });
        const { orderId } = await shop.order({
            coupons: [await shop.newCoupon({ percent: 10 })],
            dishes: [{ dishId: odd.id }],
        });
        checked.push(orderId);
        const { amounts } = await readOrder(shop.scope, orderId);
        const mollieId = await shop.pay(orderId);
        await waitForState(orderId, OrderState.Received);
        const { amountCents } = await shop.mollie.read(mollieId);
        expect(amountCents).toBe(amounts.total.netCents);
        expect((await shop.checkMoney(orderId)).paidCents).toBe(amountCents);
    });

    it.each([
        [PaymentChoice.Failed, PaymentState.Failed, 1],
        [PaymentChoice.Canceled, PaymentState.Canceled, 0],
        [PaymentChoice.Expired, PaymentState.Expired, 0],
    ])(
        'a payment that is %s leaves the order open to pay again',
        async (choice, state, mails) => {
            const { orderId } = await newOrder();
            await shop.sendMessage(await shop.answerPayment(orderId, choice));
            await waitFor(
                `The payment that is ${state}`,
                () => readPayments(shop, orderId),
                ([attempt]) => attempt?.state === state,
            );
            await waitFor(
                'The mail about the payment',
                () => readMessages(shop, orderId, MessageKind.PaymentFailed),
                (messages) => messages.length === mails,
            );
            expect(await shop.readState(orderId)).toBe(
                OrderState.WaitingForPayment,
            );
            expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);

            await payAgain(orderId);
            await shop.pay(orderId);
            await waitForState(orderId, OrderState.Received);
            expect(await shop.checkMoney(orderId)).toMatchObject({
                openCents: 0,
                paidCents: DISH_CENTS,
            });
            expect(await readPayments(shop, orderId)).toHaveLength(2);
        },
    );

    it('an order whose time to pay is over can be paid again', async () => {
        const { orderId } = await newOrder();
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.PaymentExpired);
        await payAgain(orderId);
        await shop.pay(orderId);
        await waitForState(orderId, OrderState.Received);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: DISH_CENTS,
        });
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
        const [old] = await readPayments(shop, orderId);
        const { status } = await shop.mollie.read(oldId);
        const isClosedByMollie = status === PaymentState.Canceled;
        expect(old?.state).toBe(
            isClosedByMollie ? PaymentState.Canceled : PaymentState.Replaced,
        );
        if (isClosedByMollie) {
            return;
        }

        await shop.mollie.answer(payAddressOf(first), PaymentChoice.Paid);
        await shop.sendMessage(oldId);
        await waitForMoney(
            shop,
            orderId,
            ({ paidCents }) => paidCents === DISH_CENTS,
        );
        const order = await readOrder(shop.scope, orderId);
        expect(order.state).toBe(OrderState.Received);
        expect(order.toCollectCents).toBe(0);
        await waitForAlert(shop, orderId, AlertKind.PaidOnlineAfterAll);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });
});
