import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { endUnpaidOrders } from '@minomarkt/medusa/src/jobs/end-unpaid';
import { expireHolds } from '@minomarkt/medusa/src/jobs/expire-holds';
import { repairOrders } from '@minomarkt/medusa/src/jobs/repair-orders';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { addDish } from '@minomarkt/medusa/src/workflows/cart/add-dish';
import { addPackage } from '@minomarkt/medusa/src/workflows/cart/add-package';
import {
    enterOrder,
    previewEnteredOrder,
} from '@minomarkt/medusa/src/workflows/orders/enter-order';
import { moveOrder } from '@minomarkt/medusa/src/workflows/orders/move-order';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { readLines } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import {
    readFreePieces,
    readStockItems,
} from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { setVatRate } from '@minomarkt/medusa/src/workflows/vat/set-vat-rate';
import { sumPerRate } from '@minomarkt/money';
import { addDays, addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    CouponUseState,
    OrderState,
    VatClass,
    VatDay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { crashOrder } from '../integration/money/crashed-order.ts';
import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, TestDish } from './shop.ts';
import { waitFor } from './together.ts';
import {
    letTimePass,
    readAlerts,
    readMessages,
    readPayments,
    readRefunds,
} from './watch.ts';

const DISH_CENTS = 1950;
const DISH_VAT_CENTS = 177;
const BANK_CENTS = 1000;
const POINT_CENTS = 5;
const SPENT = 50;
const HOLD_IS_OVER = 16;
const MOST_OF_A_DISH = 20;
const USUAL_PLACES = 5;
const OLD_RATE = 900;
const NEW_RATE = 1000;
const RATE_OF_TODAY = 1200;
const LONG_TEST = 120_000;
const HOLD_TABLES = ['pickup_booking', 'coupon_use', 'points_entry'] as const;

let shop: MoneyShop<PretendMollie>;
let dish: TestDish;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let checked: string[] = [];

const dishes = () => [{ dishId: dish.id }];

const guest = () => ({
    actor: { kind: ActorKind.Guest },
    channel: Channel.Site,
    key: crypto.randomUUID(),
});

function pickup(): PickupService {
    return shop.scope.resolve<PickupService>(PICKUP_MODULE);
}

async function placeOf(orderId: string) {
    const [booking, ...others] = await pickup().listPickupBookings({
        order_id: orderId,
    });
    expect(others).toEqual([]);
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking;
}

async function couponStatesOf(orderId: string) {
    const uses = await shop.scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponUses({ order_id: orderId });
    return uses.map(({ state }) => state);
}

function pointsOf(customerId: string) {
    return shop.scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
}

async function portionsLeft({ variantId }: TestDish): Promise<number> {
    const items = await readStockItems(shop.scope, [variantId]);
    const free = await readFreePieces(shop.scope, [...items.values()]);
    return [...free.values()][0] ?? 0;
}

async function amountsOf(orderId: string) {
    const rows = await shop.readLedger(orderId);
    return rows.map(({ grossCents, netCents, part, vatCents, ...row }) => ({
        couponCents: row.couponCents,
        grossCents,
        netCents,
        part,
        pointsCents: row.pointsCents,
        vatCents,
        vatRate: row.vatRate,
    }));
}

async function ratesOf(orderId: string): Promise<number[]> {
    return (await amountsOf(orderId)).map(({ vatRate }) => vatRate);
}

async function expiredOrder(chosen?: ChosenTime) {
    const { orderId } = await shop.order({
        dishes: dishes(),
        ...(chosen && { pickup: chosen }),
    });
    checked.push(orderId);
    const { pay_address: payAddress } = await shop.newestPayment(orderId);
    const mollieId = await shop.answerPayment(orderId, PaymentChoice.Late);
    await letTimePass(shop, orderId, HOLD_IS_OVER);
    await expireHolds(shop.scope);
    expect(await shop.readState(orderId)).toBe(OrderState.PaymentExpired);
    return { mollieId, orderId, payAddress: payAddress ?? '' };
}

async function passPickupTime(orderId: string): Promise<void> {
    await pickup().updatePickupBookings({
        ends_at: addMinutes(new Date(), -1),
        id: (await placeOf(orderId)).id,
        starts_at: addMinutes(new Date(), -16),
    });
}

async function endHoldsOfCart(cartId: string): Promise<void> {
    const database = shop.scope.resolve(
        ContainerRegistrationKeys.PG_CONNECTION,
    );
    for (const table of HOLD_TABLES) {
        await database(table)
            .where({ cart_id: cartId })
            .update({ hold_until: addMinutes(new Date(), -1) });
    }
}

function timeOn(day: Day): ChosenTime {
    return { day, end: '19:15', start: '19:00' };
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('orders that are not paid in time', () => {
    it('scenario 19: the end of a hold frees everything', async () => {
        const scarce = await shop.newDish({ priceCents: DISH_CENTS, stock: 2 });
        const customerId = await shop.newCustomer(SPENT);
        const { orderId } = await shop.order({
            coupons: [await shop.newCoupon({ percent: 10 })],
            customerId,
            dishes: [{ dishId: scarce.id }],
            points: SPENT,
        });
        checked.push(orderId);
        expect(await portionsLeft(scarce)).toBe(1);
        expect((await pointsOf(customerId)).free).toBe(0);
        expect(await couponStatesOf(orderId)).toEqual([CouponUseState.Held]);
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        await expireHolds(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.PaymentExpired);
        expect((await placeOf(orderId)).state).toBe(BookingState.Freed);
        expect(await portionsLeft(scarce)).toBe(2);
        expect((await pointsOf(customerId)).free).toBe(SPENT);
        expect(await couponStatesOf(orderId)).toEqual([
            CouponUseState.GivenBack,
        ]);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderUnpaid),
        ).toHaveLength(1);
    });

    it('scenario 19: Mollie is asked before the hold ends', async () => {
        const { orderId } = await shop.order({ dishes: dishes() });
        checked.push(orderId);
        await shop.answerPayment(orderId, PaymentChoice.Paid);
        await letTimePass(shop, orderId, HOLD_IS_OVER);
        await expireHolds(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect((await placeOf(orderId)).state).toBe(BookingState.Active);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderUnpaid),
        ).toEqual([]);
    });

    it('scenario 20: after its time it is cancelled in silence', async () => {
        const { orderId } = await expiredOrder();
        await passPickupTime(orderId);
        await endUnpaidOrders(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderUnpaid),
        ).toHaveLength(1);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderCancelled),
        ).toEqual([]);
    });

    it('sends a payment after the pickup time back by itself', async () => {
        const { mollieId, orderId, payAddress } = await expiredOrder();
        await passPickupTime(orderId);
        await endUnpaidOrders(shop.scope);
        await shop.mollie.answer(payAddress, PaymentChoice.Paid);
        await shop.sendMessage(mollieId);
        await waitFor(
            'The message to the customer',
            () => readMessages(shop, orderId, MessageKind.PaymentReturned),
            (found) => found.length === 1,
        );
        await waitFor(
            'The alert to staff',
            () => readAlerts(shop, orderId, AlertKind.PaymentSentBack),
            (found) => found.length === 1,
        );
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        const refunds = await readRefunds(shop, orderId);
        expect(refunds.map((refund) => refund.amount_cents)).toEqual([
            DISH_CENTS,
        ]);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderConfirmed),
        ).toEqual([]);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: 0,
        });
    });

    it(
        'scenario 21: a late payment goes over the limit',
        async () => {
            const chosen = shop.nextTime();
            await shop.changeSettings(SettingGroup.Pickup, {
                ordersPerSlot: 1,
            });
            try {
                const { mollieId, orderId, payAddress } =
                    await expiredOrder(chosen);
                const other = await shop.order(
                    { dishes: dishes(), pickup: chosen },
                    WayToPay.Cash,
                );
                checked.push(other.orderId);
                await shop.mollie.answer(payAddress, PaymentChoice.Paid);
                await shop.sendMessage(mollieId);
                await waitFor(
                    'The late payment',
                    () => shop.readState(orderId),
                    (state) => state === OrderState.Received,
                );
                const bookings = await pickup().listPickupBookings({
                    order_id: orderId,
                    state: BookingState.Active,
                });
                expect(bookings.map(({ over_limit }) => over_limit)).toEqual([
                    true,
                ]);
                expect(
                    await readAlerts(shop, orderId, AlertKind.LatePayment),
                ).toHaveLength(1);
                expect(await shop.checkMoney(orderId)).toMatchObject({
                    openCents: 0,
                    paidCents: DISH_CENTS,
                });
            } finally {
                await shop.changeSettings(SettingGroup.Pickup, {
                    ordersPerSlot: USUAL_PLACES,
                });
            }
        },
        LONG_TEST,
    );
});

describe('orders that come in another way', () => {
    it('scenario 22: the owner enters the same order', async () => {
        const code = await shop.newCoupon({ percent: 10 });
        const [caller, visitor] = [
            await shop.newCustomer(SPENT),
            await shop.newCustomer(SPENT),
        ];
        const onSite = await shop.order(
            {
                coupons: [code],
                customerId: visitor,
                dishes: dishes(),
                points: SPENT,
            },
            WayToPay.Cash,
        );
        const chosen = shop.nextTime();
        const wanted = {
            ...askedBy(owner),
            contact: {
                email: `${crypto.randomUUID()}@example.test`,
                firstName: 'Verzonnen',
                lastName: 'Beller',
                phone: '0600000021',
            },
            couponCode: code,
            customerId: caller,
            dishes: [{ choices: [], dishId: dish.id, pieces: 1 }],
            method: null,
            note: '',
            overTheLimit: false,
            packages: [],
            pickup: chosen,
            points: SPENT,
            way: WayToPay.Cash,
        };
        const { amounts } = await previewEnteredOrder(shop.scope, wanted);
        const entered = await enterOrder(shop.scope, {
            ...wanted,
            expectedTotalCents: amounts.total.netCents,
        });
        checked.push(onSite.orderId, entered.orderId);
        expect(await amountsOf(entered.orderId)).toEqual(
            await amountsOf(onSite.orderId),
        );
        expect(await couponStatesOf(entered.orderId)).toEqual(
            await couponStatesOf(onSite.orderId),
        );
        expect(await pointsOf(caller)).toEqual(await pointsOf(visitor));
        expect(await placeOf(entered.orderId)).toMatchObject({
            day: chosen.day,
            over_limit: false,
            state: BookingState.Active,
        });
        expect(await shop.readState(entered.orderId)).toBe(OrderState.Received);
    });

    it('scenario 27: nothing to pay is received at once', async () => {
        const points = DISH_CENTS / POINT_CENTS;
        const { orderId, payAddress } = await shop.order({
            customerId: await shop.newCustomer(points),
            dishes: dishes(),
            points,
        });
        checked.push(orderId);
        expect(payAddress).toBeNull();
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect(await readPayments(shop, orderId)).toEqual([]);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: 0,
        });
    });

    it('scenario 28: one more than 20 of a dish is refused', async () => {
        const packageId = await shop.newPackage({
            items: [{ dishId: dish.id, pieces: 1 }],
            price: { rule: PriceRule.Sum },
        });
        const cartId = await shop.newCart({
            dishes: [{ dishId: dish.id, pieces: MOST_OF_A_DISH }],
        });
        const alone = addDish(shop.scope).run({
            input: {
                ...guest(),
                cartId,
                choices: [],
                dishId: dish.id,
                pieces: 1,
            },
        });
        const refusal = {
            code: ProblemCode.TooManyOfDish,
            values: { dish: { id: dish.id }, maximum: MOST_OF_A_DISH },
        };
        expect(await problemOf(alone)).toMatchObject(refusal);
        const packaged = addPackage(shop.scope).run({
            input: { ...guest(), cartId, items: [], packageId, pieces: 1 },
        });
        expect(await problemOf(packaged)).toMatchObject(refusal);
    });

    it('scenario 43: a stop halfway loses no place or coupon', async () => {
        const customerId = await shop.newCustomer(SPENT);
        const cartId = await shop.newCart({
            coupons: [await shop.newCoupon({ percent: 10 })],
            customerId,
            dishes: dishes(),
            points: SPENT,
        });
        const orderId = await crashOrder(
            shop.scope,
            await shop.readOrderInput(cartId, WayToPay.Cash),
        );
        await endHoldsOfCart(cartId);
        await expireHolds(shop.scope);
        await repairOrders(shop.scope);
        await waitFor(
            'The repaired order',
            () =>
                shop.scope
                    .resolve(Modules.ORDER)
                    .retrieveOrder(orderId, { select: ['id', 'metadata'] }),
            ({ metadata }) => metadata === null,
        );
        checked.push(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect(await placeOf(orderId)).toMatchObject({
            over_limit: false,
            state: BookingState.Active,
        });
        expect(await couponStatesOf(orderId)).toEqual([CouponUseState.Used]);
        expect((await pointsOf(customerId)).balance).toBe(0);
    });
});

describe('a new VAT rate', () => {
    const newDay = addDays(dayOf(new Date()), 4);
    const lastOldDay = addDays(dayOf(new Date()), 3);

    beforeAll(async () => {
        await shop.changeSettings(SettingGroup.Ordering, {
            vatDay: VatDay.PickupDay,
        });
    });

    it('scenario 26: counts from its day, never for older', async () => {
        const older = await shop.paidOrder({
            dishes: dishes(),
            pickup: timeOn(newDay),
        });
        await waitFor(
            'The older order',
            () => shop.readState(older.orderId),
            (state) => state === OrderState.Received,
        );
        await setVatRate(shop.scope).run({
            input: {
                ...askedBy(owner),
                rate: NEW_RATE,
                validFrom: newDay,
                vatClass: VatClass.Low,
            },
        });
        const orderOn = async (day: Day) =>
            (
                await shop.order(
                    { dishes: dishes(), pickup: timeOn(day) },
                    WayToPay.Cash,
                )
            ).orderId;
        const before = await orderOn(lastOldDay);
        const after = await orderOn(newDay);
        checked.push(older.orderId, before, after);
        expect(await ratesOf(older.orderId)).toEqual([OLD_RATE]);
        expect(await ratesOf(before)).toEqual([OLD_RATE]);
        expect(await ratesOf(after)).toEqual([NEW_RATE]);
    });

    it('scenario 42: moves with the order, in the same total', async () => {
        const { orderId } = await shop.paidOrder({
            dishes: dishes(),
            pickup: timeOn(lastOldDay),
        });
        checked.push(orderId);
        await waitFor(
            'The received order',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
        await moveOrder(shop.scope).run({
            input: {
                ...askedBy(owner),
                orderId,
                otherPreorderDay: false,
                overTheLimit: false,
                pickup: timeOn(newDay),
            },
        });
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: DISH_CENTS,
        });
        const sums = sumPerRate(await shop.readLedger(orderId));
        expect(
            new Map(
                sums.map(
                    ({ netCents, vatRate }) => [vatRate, netCents] as const,
                ),
            ),
        ).toEqual(
            new Map([
                [OLD_RATE, 0],
                [NEW_RATE, DISH_CENTS],
            ]),
        );
        const perDay = new Map<Day, number>();
        for (const row of await shop.scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows({ order_id: orderId })) {
            perDay.set(
                row.tax_day,
                (perDay.get(row.tax_day) ?? 0) + row.net_cents,
            );
        }
        expect(Object.fromEntries(perDay)).toEqual({
            [lastOldDay]: 0,
            [newDay]: DISH_CENTS,
        });
    });

    it('counts for money that a bank gives back after a move', async () => {
        const { orderId } = await shop.paidOrder({
            dishes: dishes(),
            pickup: timeOn(lastOldDay),
        });
        checked.push(orderId);
        await waitFor(
            'The received order',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
        const { id, mollie_id: mollieId } = await shop.newestPayment(orderId);
        await shop.mollie.chargeBack(mollieId, BANK_CENTS);
        await syncPayments(shop.scope);
        await moveOrder(shop.scope).run({
            input: {
                ...askedBy(owner),
                orderId,
                otherPreorderDay: false,
                overTheLimit: false,
                pickup: timeOn(newDay),
            },
        });
        const [chargeback] = await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listChargebacks({ mollie_payment_id: id });
        await shop.mollie.reverseChargeback(
            mollieId,
            chargeback?.mollie_id ?? '',
        );
        for (let turn = 0; turn < 2; turn += 1) {
            await syncPayments(shop.scope);
            const sums = sumPerRate(await shop.readLedger(orderId)).filter(
                ({ netCents, vatCents }) => netCents !== 0 || vatCents !== 0,
            );
            expect(sums).toMatchObject([
                {
                    netCents: DISH_CENTS,
                    vatCents: DISH_VAT_CENTS,
                    vatRate: NEW_RATE,
                },
            ]);
            expect(await readLines(shop.scope, orderId)).toMatchObject([
                { vatCents: DISH_VAT_CENTS, vatRate: NEW_RATE },
            ]);
        }
    });

    it('scenario 45: counts for a cart from before it', async () => {
        await shop.changeSettings(SettingGroup.Ordering, {
            vatDay: VatDay.OrderDay,
        });
        const input = await shop.readOrderInput(
            await shop.newCart({ dishes: dishes() }),
            WayToPay.Cash,
        );
        await shop.scope.resolve<LedgerService>(LEDGER_MODULE).createVatRates({
            class: VatClass.Low,
            rate: RATE_OF_TODAY,
            valid_from: dayOf(new Date()),
        });
        const { orderId } = await shop.place(input);
        checked.push(orderId);
        expect(await shop.readLedger(orderId)).toMatchObject([
            { netCents: DISH_CENTS, vatRate: RATE_OF_TODAY },
        ]);
    });
});
