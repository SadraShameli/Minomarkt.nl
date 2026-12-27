import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    OrderState,
    PaymentState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { PaymentChoice } from '@minomarkt/infra/local/mollie/store';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { changeDishes } from '../change.ts';
import type { RealMollie } from '../mollie.ts';
import { startMoneyShop } from '../setup.ts';
import type { MoneyShop, TestDish } from '../shop.ts';
import { waitFor } from '../together.ts';
import {
    readPayments,
    readRefunds,
    waitForAlert,
    waitForMoney,
} from '../watch.ts';

const DISH_CENTS = 1950;
const SOUP_CENTS = 550;
const TOTAL_CENTS = DISH_CENTS + SOUP_CENTS;
const PART_CENTS = 300;

let shop: MoneyShop<RealMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;
let soup: TestDish;
let checked: string[] = [];

async function paidOrder(
    dishes: readonly TestDish[],
): Promise<{ readonly mollieId: string; readonly orderId: string }> {
    const { orderId } = await shop.order({
        dishes: dishes.map(({ id }) => ({ dishId: id })),
    });
    checked.push(orderId);
    const mollieId = await shop.pay(orderId);
    await waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
    return { mollieId, orderId };
}

async function refundPart(orderId: string, amountCents: number) {
    const target = { amountCents, what: RefundWhat.Amount } as const;
    const { key: previewKey } = await previewRefund(shop.scope, {
        orderId,
        target,
    });
    await refundOrder(shop.scope, {
        ...askedBy(owner),
        orderId,
        previewKey,
        reason: 'Verzonnen',
        stock: [],
        target,
    });
}

async function backAtMollie(mollieId: string): Promise<number> {
    return (await shop.mollie.read(mollieId)).refundedCents;
}

async function cancelToZero(orderId: string): Promise<void> {
    await startCancel(shop.scope, {
        ...askedBy(owner),
        cause: CancelCause.Staff,
        orderId,
        reason: '',
    });
    expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
    expect(await shop.checkMoney(orderId)).toMatchObject({
        leftToRefundCents: 0,
        onTheWayCents: 0,
        openCents: 0,
    });
}

beforeAll(async () => {
    shop = await startMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
    soup = await shop.newDish({ priceCents: SOUP_CENTS });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('money check 3 at Mollie: money that goes back', () => {
    it('scenario 33: a cancel after a refund gives the rest', async () => {
        const { mollieId, orderId } = await paidOrder([dish, soup]);
        await refundPart(orderId, PART_CENTS);
        expect(await backAtMollie(mollieId)).toBe(PART_CENTS);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: PART_CENTS,
            leftToRefundCents: TOTAL_CENTS - PART_CENTS,
        });
        await cancelToZero(orderId);
        expect(await backAtMollie(mollieId)).toBe(TOTAL_CENTS);
        expect(await readRefunds(shop, orderId)).toHaveLength(2);
    });

    it('scenario 16: a refund made at Mollie itself counts once', async () => {
        const { mollieId, orderId } = await paidOrder([dish, soup]);
        await shop.mollie.refundOutside(mollieId, PART_CENTS);
        await syncPayments(shop.scope);
        await syncPayments(shop.scope);
        await waitForAlert(shop, orderId, AlertKind.OutsideRefund);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: PART_CENTS,
            leftToRefundCents: TOTAL_CENTS - PART_CENTS,
        });
        await cancelToZero(orderId);
        expect(await backAtMollie(mollieId)).toBe(TOTAL_CENTS);
    });
});

describe('money check 6 at Mollie: an order that changes', () => {
    it('scenario 31: a refund takes the newest payment first', async () => {
        const { mollieId: firstId, orderId } = await paidOrder([dish]);
        await changeDishes(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: soup.id, pieces: 1 }],
        });
        expect((await shop.checkMoney(orderId)).openCents).toBe(SOUP_CENTS);
        const secondId = await shop.pay(orderId);
        expect((await shop.mollie.read(secondId)).amountCents).toBe(SOUP_CENTS);
        await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
        await refundPart(orderId, SOUP_CENTS + PART_CENTS);
        expect(await backAtMollie(secondId)).toBe(SOUP_CENTS);
        expect(await backAtMollie(firstId)).toBe(PART_CENTS);
        await cancelToZero(orderId);
        expect(await backAtMollie(firstId)).toBe(DISH_CENTS);
    });

    it('scenario 39: a cheaper order gives the difference back', async () => {
        const { mollieId, orderId } = await paidOrder([dish, soup]);
        const { lines } = await readOrder(shop.scope, orderId);
        const soupLine = lines.find(({ dishId }) => dishId === soup.id);
        await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: soupLine?.id ?? '', pieces: 0 }],
        });
        expect(await backAtMollie(mollieId)).toBe(SOUP_CENTS);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: SOUP_CENTS,
            leftToRefundCents: DISH_CENTS,
            openCents: 0,
        });
        await cancelToZero(orderId);
        expect(await backAtMollie(mollieId)).toBe(TOTAL_CENTS);
    });
});

describe('money check 8 at Mollie: paying in the shop', () => {
    it('scenario 38: an online payment that is left, then paid', async () => {
        const { orderId } = await shop.order(
            { dishes: [{ dishId: dish.id }] },
            WayToPay.Cash,
        );
        checked.push(orderId);
        for (const step of [startPreparing, makeReady]) {
            await step(shop.scope).run({
                input: { ...askedBy(owner), orderId },
            });
        }
        await shop.startPaying(orderId);
        await shop.sendMessage(
            await shop.answerPayment(orderId, PaymentChoice.Canceled),
        );
        await waitFor(
            'The payment that was left',
            () => readPayments(shop, orderId),
            ([payment]) => payment?.state === PaymentState.Canceled,
        );
        expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);

        await shop.startPaying(orderId);
        await shop.pay(orderId);
        await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
        expect(await shop.readState(orderId)).toBe(OrderState.Ready);
        await waitForAlert(shop, orderId, AlertKind.PaidOnlineAfterAll);
        expect((await readOrder(shop.scope, orderId)).toCollectCents).toBe(0);
    });
});
