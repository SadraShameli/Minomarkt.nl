import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { changeOrder } from '@minomarkt/medusa/src/workflows/orders/change-order';
import { readMessageOrder } from '@minomarkt/medusa/src/workflows/orders/order-messages';
import { readCustomerOrder } from '@minomarkt/medusa/src/workflows/orders/read/customer-order';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { readCodedLines } from '@minomarkt/medusa/src/workflows/refunds/coded-lines';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { ProblemCode } from '@minomarkt/shared/problems';
import { type RefundTarget, RefundWhat } from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    AttentionKind,
    CancelCause,
    HistoryKind,
    OrderState,
    RefundPurpose,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import { changeDishes, prepareChange } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { together, waitFor } from './together.ts';
import {
    changedMeanwhile,
    readAlerts,
    readPayments,
    readRefunds,
    waitForMoney,
} from './watch.ts';

const DISH_CENTS = 2000;
const SOUP_CENTS = 500;
const TOTAL_CENTS = DISH_CENTS + SOUP_CENTS;
const SAVING_CENTS = 250;
const REFUND_CENTS = 500;
const SOUP_SHARE_CENTS = 100;

let shop: MoneyShop<PretendMollie>;
let dish: TestDish;
let soup: TestDish;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let checked: string[] = [];

const newSoup = () => [{ choices: [], dishId: soup.id, pieces: 1 }];

const both = () => ({ dishes: [{ dishId: dish.id }, { dishId: soup.id }] });

function waitForReceived(orderId: string) {
    return waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
}

async function newOrder(cart: NewCart, way?: WayToPay): Promise<string> {
    const { orderId } = await shop.order(cart, way);
    checked.push(orderId);
    return orderId;
}

async function paidOrder(cart: NewCart): Promise<string> {
    const orderId = await newOrder(cart);
    await shop.pay(orderId);
    await waitForReceived(orderId);
    return orderId;
}

async function payDifference(orderId: string): Promise<void> {
    await shop.pay(orderId);
    await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
}

async function lineOf(orderId: string, place: number): Promise<string> {
    const { lines } = await readOrder(shop.scope, orderId);
    return lines[place]?.id ?? '';
}

async function refund(orderId: string, target: RefundTarget): Promise<void> {
    const { key } = await previewRefund(shop.scope, { orderId, target });
    await refundOrder(shop.scope, {
        ...askedBy(owner),
        orderId,
        previewKey: key,
        reason: 'Verzonnen',
        stock: [],
        target,
    });
}

async function cancelToZero(orderId: string): Promise<void> {
    await startCancel(shop.scope, {
        ...askedBy(owner),
        cause: CancelCause.Staff,
        orderId,
        reason: '',
    });
    expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
    const { backCents, openCents, paidCents } = await shop.checkMoney(orderId);
    expect(openCents).toBe(0);
    expect(backCents).toBe(paidCents);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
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

describe('money check 6: an order that changes', () => {
    it('scenario 23: only the difference is open, with coupon', async () => {
        const code = await shop.newCoupon({
            percent: 10,
            rule: { minimum_cents: DISH_CENTS },
        });
        const orderId = await paidOrder({
            coupons: [code],
            dishes: [{ dishId: dish.id }],
        });
        await changeDishes(shop, owner, orderId, { newDishes: newSoup() });
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            openCents: SOUP_CENTS * 0.9,
            paidCents: DISH_CENTS * 0.9,
        });
        const { amounts } = await readOrder(shop.scope, orderId);
        expect(amounts.coupons).toMatchObject([
            { cents: TOTAL_CENTS * 0.1, code },
        ]);
        await payDifference(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        await cancelToZero(orderId);
    });

    it('counts two coupons once, however often the order changes', async () => {
        const coupons = [
            await shop.newCoupon({ percent: 10 }),
            await shop.newCoupon({ percent: 5 }),
        ];
        const orderId = await newOrder({ ...both(), coupons }, WayToPay.Cash);
        for (const pieces of [2, 3]) {
            await changeDishes(shop, owner, orderId, {
                lines: [{ lineId: await lineOf(orderId, 0), pieces }],
            });
        }
        const { amounts, lines } = await readOrder(shop.scope, orderId);
        const coded = await readCodedLines(shop.scope, orderId);
        const { couponCents } = amounts.total;
        const sumOf = (shares: readonly { readonly cents: number }[]) =>
            shares.reduce((sum, { cents }) => sum + cents, 0);
        expect(lines.map((line) => line.pieces)).toEqual([3, 1]);
        expect(amounts.coupons).toHaveLength(2);
        expect(couponCents).toBeGreaterThan(0);
        expect(sumOf(amounts.coupons)).toBe(couponCents);
        expect(sumOf(coded.flatMap((line) => line.coupons))).toBe(couponCents);
    });

    it('scenario 24: a broken package loses its saving', async () => {
        const packageId = await shop.newPackage({
            items: [
                { dishId: dish.id, pieces: 1 },
                { dishId: soup.id, pieces: 1 },
            ],
            price: {
                discountCents: SAVING_CENTS,
                rule: PriceRule.FixedDiscount,
            },
        });
        const orderId = await paidOrder({ packageIds: [packageId] });
        const paidCents = TOTAL_CENTS - SAVING_CENTS;
        expect((await shop.checkMoney(orderId)).paidCents).toBe(paidCents);
        const preview = await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: await lineOf(orderId, 1), pieces: 0 }],
        });
        expect(preview.lostPackages).toMatchObject([
            { savingCents: SAVING_CENTS },
        ]);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: paidCents - DISH_CENTS,
            openCents: 0,
        });
        const rows = await shop.readLedger(orderId);
        expect(rows.map(({ kind }) => kind).toSorted()).toEqual([
            AmountRowKind.Change,
            AmountRowKind.Sale,
        ]);
        await cancelToZero(orderId);
    });

    it('scenario 48: a refunded piece cannot be removed again', async () => {
        const orderId = await paidOrder({
            dishes: [{ dishId: dish.id }, { dishId: soup.id, pieces: 3 }],
        });
        const lineId = await lineOf(orderId, 1);
        await refund(orderId, {
            lines: [{ lineId, pieces: 1 }],
            what: RefundWhat.Lines,
        });
        const removeAll = prepareChange(shop, owner, orderId, {
            lines: [{ lineId, pieces: 0 }],
        });
        expect((await problemOf(removeAll))?.code).toBe(
            ProblemCode.NotPossibleNow,
        );
        await changeDishes(shop, owner, orderId, {
            lines: [{ lineId, pieces: 1 }],
        });
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 3 * SOUP_CENTS,
            leftToRefundCents: DISH_CENTS,
            openCents: 0,
        });
        await cancelToZero(orderId);
    });

    it('scenario 48: a dish gives back what was left on it', async () => {
        const orderId = await paidOrder(both());
        await refund(orderId, {
            amountCents: REFUND_CENTS,
            what: RefundWhat.Amount,
        });
        await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: await lineOf(orderId, 1), pieces: 0 }],
        });
        const refunds = await readRefunds(shop, orderId);
        expect(refunds.map((row) => row.amount_cents)).toEqual([
            REFUND_CENTS,
            SOUP_CENTS - SOUP_SHARE_CENTS,
        ]);
        await cancelToZero(orderId);
    });

    it('moves no money when the total stays equal', async () => {
        const other = await shop.newDish({ priceCents: SOUP_CENTS });
        const orderId = await paidOrder(both());
        const preview = await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: await lineOf(orderId, 1), pieces: 0 }],
            newDishes: [{ choices: [], dishId: other.id, pieces: 1 }],
        });
        expect(preview.differenceCents).toBe(0);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            openCents: 0,
        });
        expect(await readPayments(shop, orderId)).toHaveLength(1);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });

    it('happens once when it is asked twice at once', async () => {
        const orderId = await paidOrder(both());
        const { input } = await prepareChange(shop, owner, orderId, {
            lines: [{ lineId: await lineOf(orderId, 1), pieces: 0 }],
        });
        const { done, refused } = await together([
            () => changeOrder(shop.scope, input),
            () => changeOrder(shop.scope, input),
        ]);
        expect(done).toHaveLength(1);
        expect(refused).toEqual([changedMeanwhile(OrderState.Received)]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        expect((await shop.checkMoney(orderId)).backCents).toBe(SOUP_CENTS);
    });

    it('adds the last portion once when it is asked twice', async () => {
        const scarce = await shop.newDish({ priceCents: SOUP_CENTS, stock: 1 });
        const orderId = await paidOrder(both());
        const { input } = await prepareChange(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: scarce.id, pieces: 1 }],
        });
        const { done, refused } = await together([
            () => changeOrder(shop.scope, input),
            () => changeOrder(shop.scope, input),
        ]);
        expect(done).toHaveLength(1);
        expect(refused).toEqual([changedMeanwhile(OrderState.Received)]);
        expect((await shop.checkMoney(orderId)).openCents).toBe(SOUP_CENTS);
        expect(await readPayments(shop, orderId)).toHaveLength(2);
    });

    it('asks the new total of an order that is not paid yet', async () => {
        const orderId = await newOrder({ dishes: [{ dishId: dish.id }] });
        await changeDishes(shop, owner, orderId, { newDishes: newSoup() });
        const payments = await readPayments(shop, orderId);
        expect(payments.map((payment) => payment.amount_cents)).toEqual([
            DISH_CENTS,
            TOTAL_CENTS,
        ]);
        await shop.pay(orderId);
        await waitForReceived(orderId);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: TOTAL_CENTS,
        });
    });

    it('leaves a cash order to be paid in the shop', async () => {
        const orderId = await newOrder(both(), WayToPay.Cash);
        await changeDishes(shop, owner, orderId, { newDishes: newSoup() });
        expect((await readOrder(shop.scope, orderId)).toCollectCents).toBe(
            TOTAL_CENTS + SOUP_CENTS,
        );
        expect(await readPayments(shop, orderId)).toEqual([]);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });

    it('owes what a bank gives back for a dish that is gone', async () => {
        const orderId = await paidOrder(both());
        const { id, mollie_id: mollieId } = await shop.newestPayment(orderId);
        await shop.mollie.chargeBack(mollieId, TOTAL_CENTS);
        await syncPayments(shop.scope);
        await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: await lineOf(orderId, 1), pieces: 0 }],
        });
        const changed = await readOrder(shop.scope, orderId);
        expect(changed.amounts.total.netCents).toBe(DISH_CENTS);
        expect(changed.removedDishes).toEqual([]);
        expect(changed.history).toContainEqual(
            expect.objectContaining({
                kind: HistoryKind.Change,
                newCents: DISH_CENTS,
                oldCents: TOTAL_CENTS,
            }),
        );
        const { customer } = await readMessageOrder(shop.scope, orderId);
        expect(customer).toMatchObject({ openCents: 0, owedCents: 0 });
        expect(customer.amounts.total.netCents).toBe(DISH_CENTS);
        const [chargeback] = await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listChargebacks({ mollie_payment_id: id });
        await shop.mollie.reverseChargeback(
            mollieId,
            chargeback?.mollie_id ?? '',
        );
        for (let turn = 0; turn < 2; turn += 1) {
            await syncPayments(shop.scope);
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: 0,
                openCents: -SOUP_CENTS,
                owedDifferenceCents: SOUP_CENTS,
            });
            expect(await readRefunds(shop, orderId)).toEqual([]);
        }
        const order = await readOrder(shop.scope, orderId);
        expect(order.amounts.total.netCents).toBe(DISH_CENTS);
        expect(order.owedCents).toBe(SOUP_CENTS);
        expect(await readCustomerOrder(shop.scope, orderId)).toMatchObject({
            owedCents: SOUP_CENTS,
        });
        expect(order.attention).toEqual([
            {
                amountCents: SOUP_CENTS,
                kind: AttentionKind.MoneyBack,
                points: null,
            },
        ]);
        expect(
            await readAlerts(shop, orderId, AlertKind.Chargeback),
        ).toHaveLength(2);
        await refund(orderId, {
            amountCents: SOUP_CENTS,
            what: RefundWhat.Amount,
        });
        expect(await readRefunds(shop, orderId)).toMatchObject([
            { amount_cents: SOUP_CENTS, purpose: RefundPurpose.Difference },
        ]);
        expect((await readOrder(shop.scope, orderId)).attention).toEqual([]);
        expect(await shop.checkMoney(orderId)).toMatchObject({ openCents: 0 });
        await cancelToZero(orderId);
    });

    it('refuses a change that a refund at the bank would spoil', async () => {
        const orderId = await paidOrder(both());
        const { mollie_id: mollieId } = await shop.newestPayment(orderId);
        await shop.mollie.chargeBack(mollieId, DISH_CENTS);
        await syncPayments(shop.scope);
        const [dishLine, soupLine] = [
            await lineOf(orderId, 0),
            await lineOf(orderId, 1),
        ];
        const withoutDish = { lines: [{ lineId: dishLine, pieces: 0 }] };
        const { input } = await prepareChange(
            shop,
            owner,
            orderId,
            withoutDish,
        );
        await refund(orderId, {
            lines: [{ lineId: soupLine, pieces: 1 }],
            what: RefundWhat.Lines,
        });
        expect(
            await problemOf(prepareChange(shop, owner, orderId, withoutDish)),
        ).toEqual({ code: ProblemCode.ChangeNotExact, values: {} });
        expect(await problemOf(changeOrder(shop.scope, input))).not.toBeNull();
        expect(
            (await readOrder(shop.scope, orderId)).amounts.total.netCents,
        ).toBe(TOTAL_CENTS);
        await changeDishes(shop, owner, orderId, { newDishes: newSoup() });
    });
});
