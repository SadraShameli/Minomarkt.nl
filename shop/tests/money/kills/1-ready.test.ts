import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import { readMessages } from '../watch.ts';
import { LONG_TEST, stopBeforeEveryWrite } from './every-write.ts';
import {
    HELD_ONCE,
    newStockedCart,
    orderUpTo,
    readOpenFulfillments,
    USED_ONCE,
} from './stocked-order.ts';

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
});

afterAll(() => shop.stop());

describe('an order that becomes ready and stops before any write', () => {
    it.each([WayToPay.Online, WayToPay.Cash])(
        'is packed once, uses its stock once and tells it once, %s',
        async (way) => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, { runJob }) => {
                    const state = await shop.readState(orderId);
                    await runJob();
                    if (state !== OrderState.Ready) {
                        expect(await readStock()).toEqual([
                            HELD_ONCE,
                            HELD_ONCE,
                        ]);
                        await makeReady(shop.scope).run({
                            input: { ...askedBy(owner), orderId },
                        });
                    }
                    expect(await shop.readState(orderId)).toBe(
                        OrderState.Ready,
                    );
                    expect(await readStock()).toEqual([USED_ONCE, USED_ONCE]);
                    expect(
                        await readOpenFulfillments(shop, orderId),
                    ).toHaveLength(1);
                    expect(
                        await readMessages(
                            shop,
                            orderId,
                            MessageKind.OrderReady,
                        ),
                    ).toHaveLength(1);
                    await shop.checkMoney(orderId);
                },
                make: async () => {
                    const { cart, readStock } = await newStockedCart(shop);
                    const orderId = await orderUpTo(
                        shop,
                        owner,
                        cart,
                        way,
                        OrderState.Preparing,
                    );
                    return {
                        asked: {
                            action: StoppedAction.MakeReady,
                            input: { ...askedBy(owner), orderId },
                        },
                        orderId,
                        readStock,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );
});
