import {
    type RefundTarget,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    DepositMode,
    OrderState,
    VatClass,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { readMessageOrder } from '@minomarkt/medusa/src/workflows/orders/order-messages';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { readLineRows } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import { askedBy } from '../integration/money/invented-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { waitFor } from './together.ts';

const BEER_CENTS = 370;
const DEPOSIT_CENTS = 15;
const LONG_TEST = 120_000;

let shop: MoneyShop<PretendMollie>;
let beer: TestDish;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;

function setMode(depositMode: DepositMode): Promise<void> {
    return shop.changeSettings(SettingGroup.Ordering, { depositMode });
}

async function pointsOf(customerId: string) {
    const { balance, pending } = await shop.scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
    return { balance, pending };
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

async function refundBeers(orderId: string, pieces: number): Promise<void> {
    const [line] = await readLineRows(shop.scope, orderId);
    await refund(orderId, {
        lines: [{ lineId: line?.line_item_id ?? '', pieces }],
        what: RefundWhat.Lines,
    });
}

async function receivedOrder(cart: NewCart) {
    const order = await shop.paidOrder(cart);
    await waitFor(
        'The payment',
        () => shop.readState(order.orderId),
        (state) => state === OrderState.Received,
    );
    return order;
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
    beer = await shop.newDish({
        depositCents: DEPOSIT_CENTS,
        priceCents: BEER_CENTS,
        vat: VatClass.High,
    });
}, LONG_TEST);

afterAll(async () => {
    await shop.stop();
}, LONG_TEST);

describe('points over a deposit', () => {
    it('leaves out a deposit inside the price, from ordering to refund', async () => {
        await setMode(DepositMode.Included);
        const customerId = await shop.newCustomer();
        const { orderId } = await receivedOrder({
            customerId,
            dishes: [{ dishId: beer.id, pieces: 6 }],
        });
        expect((await readOrder(shop.scope, orderId)).amounts).toMatchObject({
            depositCents: 90,
            goodsCents: 2220,
            total: { netCents: 2220 },
        });
        const { customer } = await readMessageOrder(shop.scope, orderId);
        expect(customer.amounts.depositCents).toBe(90);
        expect(await pointsOf(customerId)).toEqual({ balance: 0, pending: 21 });

        await setMode(DepositMode.Off);
        await refundBeers(orderId, 1);
        expect(await pointsOf(customerId)).toEqual({ balance: 0, pending: 17 });
        await pickUp(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);
        expect(await pointsOf(customerId)).toEqual({ balance: 17, pending: 0 });
        await refundBeers(orderId, 2);
        expect(await pointsOf(customerId)).toEqual({ balance: 11, pending: 0 });
        await shop.checkMoney(orderId);
    });

    it('leaves out a deposit that is charged apart', async () => {
        await setMode(DepositMode.Separate);
        const customerId = await shop.newCustomer();
        const { orderId } = await receivedOrder({
            customerId,
            dishes: [{ dishId: beer.id, pieces: 6 }],
        });
        expect((await readOrder(shop.scope, orderId)).amounts).toMatchObject({
            depositCents: 90,
            goodsCents: 2220,
            total: { netCents: 2310 },
        });
        await setMode(DepositMode.Included);
        await pickUp(orderId);
        expect(await pointsOf(customerId)).toEqual({ balance: 22, pending: 0 });
    });

    it('counts the deposit in a package, with a coupon', async () => {
        await setMode(DepositMode.Included);
        const packageId = await shop.newPackage({
            items: [{ dishId: beer.id, pieces: 6 }],
            price: { discountCents: 120, rule: PriceRule.FixedDiscount },
        });
        const customerId = await shop.newCustomer();
        const { orderId } = await receivedOrder({
            coupons: [await shop.newCoupon({ amountCents: 100 })],
            customerId,
            packageIds: [packageId],
        });
        expect((await readOrder(shop.scope, orderId)).amounts).toMatchObject({
            depositCents: 90,
            total: { netCents: 2000 },
        });
        expect(await pointsOf(customerId)).toEqual({ balance: 0, pending: 19 });
    });

    it('gives points over the whole price when the deposit is off', async () => {
        await setMode(DepositMode.Off);
        const customerId = await shop.newCustomer();
        const { orderId } = await receivedOrder({
            customerId,
            dishes: [{ dishId: beer.id, pieces: 6 }],
        });
        await setMode(DepositMode.Included);
        await pickUp(orderId);
        expect(await pointsOf(customerId)).toEqual({ balance: 22, pending: 0 });
    });
});
