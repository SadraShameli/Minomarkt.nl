import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { forgetSettings } from '@minomarkt/medusa/src/modules/system/settings/read';
import { correctStep } from '@minomarkt/medusa/src/workflows/orders/correct-step';
import { delayOrder } from '@minomarkt/medusa/src/workflows/orders/delay-order';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { readLines } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { setVatRate } from '@minomarkt/medusa/src/workflows/vat/set-vat-rate';
import { sumPerRate } from '@minomarkt/money';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { RefundWhat } from '@minomarkt/shared/shapes/refund';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    OrderState,
    VatClass,
    VatDay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PretendMollie } from '../mollie.ts';
import { startPretendMoneyShop } from '../setup.ts';
import type { MoneyShop, TestDish } from '../shop.ts';
import { StoppedAction } from '../stop-at.ts';
import { readMessages, readRefunds } from '../watch.ts';
import { LONG_TEST, stopBeforeEveryWrite } from './every-write.ts';
import {
    HELD_ONCE,
    NEVER_ORDERED,
    newStockedCart,
    orderUpTo,
    readOpenFulfillments,
    readPlaces,
    TOTAL_CENTS,
    USED_ONCE,
} from './stocked-order.ts';

const REASON = 'Verkeerde knop';
const DISH_CENTS = 1950;
const OLD_RATE = 900;
const NEW_RATE = 1000;
const ORDERS_PER_SLOT = 50;
const DELAY_IN_MS = 15 * 60_000;

const NEW_DAY = addDays(dayOf(new Date()), 4);
const LAST_OLD_DAY = addDays(dayOf(new Date()), 3);

type StateToCorrect = typeof OrderState.PickedUp | typeof OrderState.Ready;

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;

function timeOn(day: Day) {
    return { day, end: '19:15', start: '19:00' };
}

function received(pickup = shop.nextTime()): Promise<string> {
    return orderUpTo(
        shop,
        owner,
        { dishes: [{ dishId: dish.id }], pickup },
        WayToPay.Online,
        OrderState.Received,
    );
}

async function startOf(orderId: string): Promise<Date> {
    const [booking] = await shop.scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({
            order_id: orderId,
            state: BookingState.Active,
        });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking.starts_at;
}

async function peopleOf(
    orderId: string,
    action: StaffAction,
): Promise<(string | null)[]> {
    const lines = await shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .listActionLogs({ action, subject: orderId });
    return lines.map(({ person }) => person);
}

function correction(orderId: string, seenState: StateToCorrect) {
    return { ...askedBy(owner), orderId, reason: REASON, seenState };
}

async function orderToCorrect(seenState: StateToCorrect) {
    const { cart, readStock } = await newStockedCart(shop);
    const orderId = await orderUpTo(
        shop,
        owner,
        cart,
        WayToPay.Cash,
        seenState,
    );
    return {
        asked: {
            action: StoppedAction.CorrectStep,
            input: correction(orderId, seenState),
        },
        orderId,
        readStock,
    } as const;
}

async function finishCorrection(
    orderId: string,
    seenState: StateToCorrect,
    runJob: () => Promise<void>,
): Promise<void> {
    const state = await shop.readState(orderId);
    await runJob();
    if (state === seenState) {
        await correctStep(shop.scope).run({
            input: correction(orderId, seenState),
        });
    }
    expect(await peopleOf(orderId, StaffAction.OrderCorrectStep)).toEqual([
        owner.staffId,
    ]);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
    await shop.changeSettings(SettingGroup.Pickup, {
        ordersPerSlot: ORDERS_PER_SLOT,
    });
    await shop.changeSettings(SettingGroup.Ordering, {
        vatDay: VatDay.PickupDay,
    });
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).changeSetting({
        change: (stored) => ({ ...stored, smsEnabled: true }),
        encryptedKeys: { birdKey: encryptText('bk_eu1_invented') },
        group: SettingGroup.Keys,
        person: null,
    });
    forgetSettings(SettingGroup.Keys);
    await setVatRate(shop.scope).run({
        input: {
            ...askedBy(owner),
            rate: NEW_RATE,
            validFrom: NEW_DAY,
            vatClass: VatClass.Low,
        },
    });
});

afterAll(() => shop.stop());

describe('the job repair-orders, after a stop before any write', () => {
    it(
        'packs a ready order once and tells it once',
        async () => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, runJob) => {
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
                    expect(
                        (await peopleOf(orderId, StaffAction.OrderStep)).length,
                    ).toBe(2);
                    await handOver(shop.scope, { ...askedBy(owner), orderId });
                    expect(await shop.checkMoney(orderId)).toMatchObject({
                        openCents: 0,
                        paidCents: TOTAL_CENTS,
                    });
                },
                make: async () => {
                    const { cart, readStock } = await newStockedCart(shop);
                    const orderId = await orderUpTo(
                        shop,
                        owner,
                        cart,
                        WayToPay.Cash,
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

    it(
        'finishes a step back from ready',
        async () => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, runJob) => {
                    await finishCorrection(orderId, OrderState.Ready, runJob);
                    expect(await shop.readState(orderId)).toBe(
                        OrderState.Preparing,
                    );
                    expect(await readStock()).toEqual([HELD_ONCE, HELD_ONCE]);
                    expect(await readOpenFulfillments(shop, orderId)).toEqual(
                        [],
                    );
                    await makeReady(shop.scope).run({
                        input: { ...askedBy(owner), orderId },
                    });
                    expect(await readStock()).toEqual([USED_ONCE, USED_ONCE]);
                    await shop.checkMoney(orderId);
                },
                make: () => orderToCorrect(OrderState.Ready),
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'finishes a step back from picked up: cash, place and money',
        async () => {
            const readCash = (orderId: string) =>
                shop.scope
                    .resolve<PaymentsService>(PAYMENTS_MODULE)
                    .listCashPayments({ order_id: orderId });
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, runJob) => {
                    await finishCorrection(
                        orderId,
                        OrderState.PickedUp,
                        runJob,
                    );
                    expect(await shop.readState(orderId)).toBe(
                        OrderState.Ready,
                    );
                    expect(await readStock()).toEqual([USED_ONCE, USED_ONCE]);
                    expect(await readCash(orderId)).toMatchObject([
                        {
                            taken_back_at: expect.any(Date) as unknown,
                            taken_back_by: owner.staffId,
                            taken_back_reason: expect.stringContaining(
                                REASON,
                            ) as unknown,
                        },
                    ]);
                    expect(await readPlaces(shop, orderId)).toEqual([
                        BookingState.Active,
                    ]);
                    expect(
                        await readOpenFulfillments(shop, orderId),
                    ).toMatchObject([{ delivered_at: null }]);
                    expect(await shop.checkMoney(orderId)).toMatchObject({
                        openCents: TOTAL_CENTS,
                        paidCents: 0,
                    });
                    await handOver(shop.scope, { ...askedBy(owner), orderId });
                    expect(await shop.checkMoney(orderId)).toMatchObject({
                        openCents: 0,
                        paidCents: TOTAL_CENTS,
                    });
                },
                make: () => orderToCorrect(OrderState.PickedUp),
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'tells and logs a delay once',
        async () => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ asked, orderId, start }, runJob) => {
                    const isMoved =
                        (await startOf(orderId)).getTime() !== start.getTime();
                    await runJob();
                    if (!isMoved) {
                        await delayOrder(shop.scope).run({
                            input: asked.input,
                        });
                    }
                    expect((await startOf(orderId)).getTime()).toBe(
                        start.getTime() + DELAY_IN_MS,
                    );
                    expect(
                        await peopleOf(orderId, StaffAction.OrderDelay),
                    ).toEqual([owner.staffId]);
                    expect(
                        await readMessages(
                            shop,
                            orderId,
                            MessageKind.OrderDelayedSms,
                        ),
                    ).toHaveLength(1);
                },
                make: async () => {
                    const orderId = await received();
                    const start = await startOf(orderId);
                    return {
                        asked: {
                            action: StoppedAction.DelayOrder,
                            input: {
                                ...askedBy(owner),
                                orderId,
                                seenStart: start.toISOString(),
                            },
                        },
                        orderId,
                        start,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'books the VAT of a move to a day with another rate once',
        async () => {
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ asked, orderId }, runJob) => {
                    const isMoved = dayOf(await startOf(orderId)) === NEW_DAY;
                    await runJob();
                    if (!isMoved) {
                        await moveOrder(shop.scope).run({ input: asked.input });
                    }
                    expect(dayOf(await startOf(orderId))).toBe(NEW_DAY);
                    expect(
                        await peopleOf(orderId, StaffAction.OrderMove),
                    ).toEqual([owner.staffId]);
                    expect(
                        (await readLines(shop.scope, orderId)).map(
                            ({ vatRate }) => vatRate,
                        ),
                    ).toEqual([NEW_RATE]);
                    expect(
                        sumPerRate(await shop.readLedger(orderId)).map(
                            ({ netCents, vatRate }) => [vatRate, netCents],
                        ),
                    ).toEqual([
                        [OLD_RATE, 0],
                        [NEW_RATE, DISH_CENTS],
                    ]);
                    expect(await shop.checkMoney(orderId)).toMatchObject({
                        openCents: 0,
                        paidCents: DISH_CENTS,
                    });
                },
                make: async () => {
                    const orderId = await received(timeOn(LAST_OLD_DAY));
                    return {
                        asked: {
                            action: StoppedAction.MoveOrder,
                            input: {
                                ...askedBy(owner),
                                orderId,
                                otherPreorderDay: false,
                                overTheLimit: false,
                                pickup: timeOn(NEW_DAY),
                            },
                        },
                        orderId,
                    };
                },
            });
            expect(faults).toEqual([]);
        },
        LONG_TEST,
    );

    it(
        'puts refunded pieces back into the stock once',
        async () => {
            const refundOf = async (orderId: string) => {
                const [line] = await readLines(shop.scope, orderId);
                const target = {
                    lines: [{ lineId: line?.lineId ?? '', pieces: 1 }],
                    what: RefundWhat.Lines,
                } as const;
                const { key, stockQuestions } = await previewRefund(
                    shop.scope,
                    { orderId, target },
                );
                return {
                    ...askedBy(owner),
                    orderId,
                    previewKey: key,
                    reason: REASON,
                    stock: stockQuestions.map(({ choiceId, lineId }) => ({
                        backInStock: true,
                        choiceId,
                        lineId,
                    })),
                    target,
                };
            };
            const faults = await stopBeforeEveryWrite(shop, {
                check: async ({ orderId, readStock }, runJob) => {
                    const refunds = await readRefunds(shop, orderId);
                    await runJob();
                    if (refunds.length === 0) {
                        await refundOrder(shop.scope, await refundOf(orderId));
                    }
                    await runJob();
                    expect(await readRefunds(shop, orderId)).toHaveLength(1);
                    expect(await readStock()).toEqual([
                        NEVER_ORDERED,
                        NEVER_ORDERED,
                    ]);
                },
                make: async () => {
                    const { cart, readStock } = await newStockedCart(shop);
                    const orderId = await orderUpTo(
                        shop,
                        owner,
                        cart,
                        WayToPay.Online,
                        OrderState.PickedUp,
                    );
                    return {
                        asked: {
                            action: StoppedAction.RefundOrder,
                            input: await refundOf(orderId),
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
