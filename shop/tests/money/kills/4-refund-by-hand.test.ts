import { dayOf } from '@minomarkt/shared/dates';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { refundByHand } from '@minomarkt/medusa/src/workflows/refunds/refund-by-hand';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import { readRefunds } from '../watch.ts';
import { LONG_TEST, stopBeforeEveryWrite } from './every-write.ts';
import {
    expectSameAtMedusa,
    expectSameTotalAtMedusa,
    newStockedCart,
    orderUpTo,
    readGivenBack,
    TOTAL_CENTS,
} from './stocked-order.ts';

const PART_CENTS = 300;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function refundOf(orderId: string) {
    return {
        ...askedBy(owner),
        amountCents: PART_CENTS,
        day: dayOf(new Date()),
        orderId,
        reason: 'Verzonnen',
        triesAgain: null,
    };
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
});

afterAll(() => shop.stop());

it(
    'a cash refund that stops before any write is told to Medusa once',
    async () => {
        const faults = await stopBeforeEveryWrite(shop, {
            check: async ({ orderId }, { runJob }) => {
                const isSaved = (await readRefunds(shop, orderId)).length > 0;
                await runJob();
                if (!isSaved) {
                    await refundByHand(shop.scope, refundOf(orderId));
                }
                const refunds = await readRefunds(shop, orderId);
                expect(refunds).toHaveLength(1);
                expect(refunds[0]?.refund_id).not.toBeNull();
                expect(await readGivenBack(shop, orderId)).toEqual([
                    PART_CENTS,
                ]);
                expect(await shop.checkMoney(orderId)).toMatchObject({
                    backCents: PART_CENTS,
                    onTheWayCents: 0,
                    openCents: 0,
                    paidCents: TOTAL_CENTS,
                });
                await expectSameAtMedusa(shop, orderId);
                await expectSameTotalAtMedusa(shop, orderId);
            },
            make: async () => {
                const { cart } = await newStockedCart(shop);
                const orderId = await orderUpTo(
                    shop,
                    owner,
                    cart,
                    WayToPay.Cash,
                    OrderState.PickedUp,
                );
                return {
                    asked: {
                        action: StoppedAction.RefundByHand,
                        input: refundOf(orderId),
                    },
                    orderId,
                };
            },
        });
        expect(faults).toEqual([]);
    },
    LONG_TEST,
);
