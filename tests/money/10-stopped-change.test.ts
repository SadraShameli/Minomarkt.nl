import {
    finishStoppedChange,
    stoppedChange,
} from '@minomarkt/medusa/src/workflows/orders/settle-difference';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    readFreePieces,
    readStockItems,
} from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { askedBy } from '../integration/money/invented-order.ts';
import { changeDishes, prepareChange } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish } from './shop.ts';
import { type CallPoint, stopActionAt, StoppedAction } from './stop-at.ts';
import { waitFor } from './together.ts';
import { letTimePass, readMessages, readRefunds } from './watch.ts';

const DISH_CENTS = 2000;
const SOUP_CENTS = 500;
const TOTAL_CENTS = DISH_CENTS + SOUP_CENTS;
const STOCK = 100;
const LONG_TEST = 240_000;

const CONFIRMED = {
    call: 'confirmOrderChange',
    service: 'order',
    times: 1,
} as const;

const POINTS: Readonly<Record<string, CallPoint>> = {
    'the stock moves': {
        after: CONFIRMED,
        before: { call: 'listInventoryLevels', service: 'inventory' },
    },
    'our lines are saved': {
        after: CONFIRMED,
        before: { call: 'updateOrderLineAmounts', service: 'orders' },
    },
    'the ledger row is written': {
        after: CONFIRMED,
        before: { call: 'createAmountRows', service: 'ledger' },
    },
    'the change is marked': {
        after: CONFIRMED,
        before: { call: 'updateOrderChanges', service: 'order' },
    },
};

let shop: MoneyShop<PretendMollie>;
let dish: TestDish;
let soup: TestDish;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

async function soupsLeft(): Promise<number> {
    const items = await readStockItems(shop.scope, [soup.variantId]);
    const free = await readFreePieces(shop.scope, [...items.values()]);
    return [...free.values()][0] ?? 0;
}

async function newOrder(way: WayToPay): Promise<string> {
    const { orderId } = await shop.order(
        { dishes: [{ dishId: dish.id }, { dishId: soup.id }] },
        way,
    );
    if (way === WayToPay.Online) {
        await shop.pay(orderId);
        await waitFor(
            'The received order',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
    }
    return orderId;
}

async function soupLine(orderId: string): Promise<string> {
    const { lines } = await readOrder(shop.scope, orderId);
    return lines.find(({ dishId }) => dishId === soup.id)?.id ?? '';
}

async function stopAt(
    orderId: string,
    pieces: number,
    point: CallPoint,
): Promise<void> {
    const { input } = await prepareChange(shop, owner, orderId, {
        lines: [{ lineId: await soupLine(orderId), pieces }],
    });
    await stopActionAt(
        shop,
        {
            action: StoppedAction.ChangeOrder,
            input: { ...input, tellCustomer: true },
        },
        point,
    );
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
    soup = await shop.newDish({ priceCents: SOUP_CENTS, stock: STOCK });
});

afterAll(() => shop.stop());

describe('a change that stops halfway', () => {
    const { find } = stoppedChange;

    it.each(Object.entries(POINTS))(
        'is finished when it stops before %s',
        async (_name, point) => {
            const left = await soupsLeft();
            const dearer = await newOrder(WayToPay.Online);
            await stopAt(dearer, 2, point);
            const found = await find(shop.scope, new Date());
            expect(found).toContain(dearer);
            await finishStoppedChange(shop.scope, dearer);
            await finishStoppedChange(shop.scope, dearer);
            expect(await shop.checkMoney(dearer)).toMatchObject({
                openCents: SOUP_CENTS,
                paidCents: TOTAL_CENTS,
            });
            expect(
                await readMessages(shop, dearer, MessageKind.PaymentLink),
            ).toHaveLength(1);
            expect(
                await readMessages(shop, dearer, MessageKind.OrderDetails),
            ).toHaveLength(1);
            expect(await soupsLeft()).toBe(left - 2);

            const cheaper = await newOrder(WayToPay.Online);
            await stopAt(cheaper, 0, point);
            await finishStoppedChange(shop.scope, cheaper);
            await finishStoppedChange(shop.scope, cheaper);
            expect(await shop.checkMoney(cheaper)).toMatchObject({
                backCents: SOUP_CENTS,
                openCents: 0,
            });
            expect(await readRefunds(shop, cheaper)).toHaveLength(1);
            expect(await soupsLeft()).toBe(left - 2);

            await cancelToZero(dearer);
            await cancelToZero(cheaper);
            expect(await soupsLeft()).toBe(left);
            expect(await find(shop.scope, new Date())).toEqual(
                [],
            );
        },
        LONG_TEST,
    );

    it(
        'pays the difference back once when the job finds it',
        async () => {
            const orderId = await newOrder(WayToPay.Online);
            await stopAt(orderId, 0, {
                after: CONFIRMED,
                before: { call: 'createRefundRecords', service: 'payments' },
            });
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            await syncPayments(shop.scope);
            const refunds = await readRefunds(shop, orderId);
            expect(refunds.map((refund) => refund.amount_cents)).toEqual([
                SOUP_CENTS,
            ]);
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: SOUP_CENTS,
                openCents: 0,
            });
            await cancelToZero(orderId);
        },
        LONG_TEST,
    );

    it(
        'is thrown away when it was not confirmed',
        async () => {
            const orderId = await newOrder(WayToPay.Cash);
            await stopAt(orderId, 2, {
                after: null,
                before: { call: CONFIRMED.call, service: CONFIRMED.service },
            });
            await finishStoppedChange(shop.scope, orderId);
            expect((await shop.checkMoney(orderId)).openCents).toBe(
                TOTAL_CENTS,
            );
            await changeDishes(shop, owner, orderId, {
                lines: [{ lineId: await soupLine(orderId), pieces: 2 }],
            });
            expect((await shop.checkMoney(orderId)).openCents).toBe(
                TOTAL_CENTS + SOUP_CENTS,
            );
        },
        LONG_TEST,
    );

    it(
        'is finished by a cancel before it starts',
        async () => {
            const left = await soupsLeft();
            const orderId = await newOrder(WayToPay.Online);
            await stopAt(orderId, 0, {
                after: CONFIRMED,
                before: { call: 'createAmountRows', service: 'ledger' },
            });
            await cancelToZero(orderId);
            expect(await soupsLeft()).toBe(left);
        },
        LONG_TEST,
    );
});
