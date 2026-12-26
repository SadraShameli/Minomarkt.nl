import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import {
    CouponUseState,
    OrderState,
    PaymentOutcome,
    PaymentState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { personKeys } from '../../../apps/medusa/src/lib/person-key.ts';
import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { COUPONS_MODULE } from '../../../apps/medusa/src/modules/coupons/index.ts';
import type {
    CouponPerson,
    CouponsService,
} from '../../../apps/medusa/src/modules/coupons/service.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { settleUses } from '../../../apps/medusa/src/workflows/customers/settle-coupon-use.ts';
import { type StartedShop, startShop } from '../start.ts';

const CODE = 'VERZONNEN10';
const SOON = new Date('2099-01-01T12:00:00Z');
const LATER = new Date('2099-01-01T12:15:00Z');
const PEOPLE_AT_ONCE = 10;

let shop: StartedShop;
let coupons: CouponsService;

function personWith(
    contact: Parameters<typeof personKeys>[0],
    customerId: string | null = null,
): CouponPerson {
    return { customerId, ...personKeys(contact) };
}

function somebody(): CouponPerson {
    return personWith({ email: `${randomUUID()}@example.test` });
}

async function newCoupon(limits: {
    times_per_person?: number;
    times_in_total?: number;
}): Promise<string> {
    const promotionId = `promo_${randomUUID()}`;
    await coupons.createCouponRules({ promotion_id: promotionId, ...limits });
    return promotionId;
}

function take(
    promotionId: string,
    person: CouponPerson,
    cartId = `cart_${randomUUID()}`,
): Promise<void> {
    return coupons.take(shop.scope, {
        promotionId,
        cartId,
        code: CODE,
        person,
        holdUntil: SOON,
    });
}

async function problemOf(work: Promise<unknown>) {
    try {
        await work;
    } catch (error) {
        return readProblem(error);
    }
    return null;
}

const USED = { code: ProblemCode.CouponUsed, values: { code: CODE } };

beforeAll(async () => {
    shop = await startShop();
    coupons = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
});

afterAll(() => shop.stop());

describe('one person', () => {
    it.each([
        [{ email: 'gast@example.test' }, { email: ' Gast@Example.TEST ' }],
        [{ phone: '0612345678' }, { phone: '+31 6 12 34 56 78' }],
        [
            { email: 'gast@example.test', phone: '0612345678' },
            { email: 'ander@example.test', phone: '0031612345678' },
        ],
    ])('is the same with %j and %j', async (first, second) => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        await take(promotionId, personWith(first));
        expect(await problemOf(take(promotionId, personWith(second)))).toEqual(
            USED,
        );
    });

    it('is the same with one account and another address', async () => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        const customerId = `cus_${randomUUID()}`;
        await take(
            promotionId,
            personWith({ email: 'gast@example.test' }, customerId),
        );
        const again = personWith({ email: 'ander@example.test' }, customerId);
        expect(await problemOf(take(promotionId, again))).toEqual(USED);
    });

    it('counts an order once when account, address and phone fit', async () => {
        const promotionId = await newCoupon({});
        const person = personWith(
            { email: 'gast@example.test', phone: '0612345678' },
            `cus_${randomUUID()}`,
        );
        await take(promotionId, person);
        expect(await coupons.countUse(promotionId, person)).toEqual({
            byPerson: 1,
            inTotal: 1,
        });
    });

    it('is not every guest without an address', async () => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        await take(promotionId, personWith({ phone: '0612345678' }));
        const other = personWith({ phone: '0600000021' });
        expect(await coupons.countUse(promotionId, other)).toEqual({
            byPerson: 0,
            inTotal: 1,
        });
        await take(promotionId, other);
    });

    it('does not count the use of the own cart', async () => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        const person = somebody();
        await take(promotionId, person, 'cart_own');
        expect(
            await coupons.countUse(promotionId, person, 'cart_own'),
        ).toEqual({ byPerson: 0, inTotal: 0 });
    });
});

describe('at the same moment', () => {
    it('gives the last use to one of ten people', async () => {
        const promotionId = await newCoupon({ times_in_total: 1 });
        const problems = await Promise.all(
            Array.from({ length: PEOPLE_AT_ONCE }, () =>
                problemOf(take(promotionId, somebody())),
            ),
        );
        expect(problems.filter((problem) => problem === null)).toHaveLength(1);
        expect(problems.filter((problem) => problem !== null)).toEqual(
            Array.from({ length: PEOPLE_AT_ONCE - 1 }, () => USED),
        );
    });

    it('gives one person with two carts one use', async () => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        const person = somebody();
        const problems = await Promise.all([
            problemOf(take(promotionId, person)),
            problemOf(take(promotionId, person)),
        ]);
        expect(problems).toHaveLength(2);
        expect(problems).toContainEqual(null);
        expect(problems).toContainEqual(USED);
    });
});

describe('from cart to order', () => {
    it('takes once for one cart and moves the end of the hold', async () => {
        const promotionId = await newCoupon({ times_per_person: 1 });
        const person = somebody();
        const cartId = `cart_${randomUUID()}`;
        const orderId = `order_${randomUUID()}`;
        const order = { promotionId, orderId };
        await take(promotionId, person, cartId);
        await take(promotionId, person, cartId);
        await coupons.giveOrder(shop.scope, {
            ...order,
            cartId,
            holdUntil: LATER,
        });
        expect(
            await coupons.listCouponUses({ promotion_id: promotionId }),
        ).toEqual([
            expect.objectContaining({
                cart_id: cartId,
                order_id: orderId,
                hold_until: LATER,
                state: CouponUseState.Held,
            }),
        ]);
        expect(await coupons.use(shop.scope, order)).toBe(true);
        expect(await coupons.use(shop.scope, order)).toBe(true);
        expect(
            await coupons.listCouponUses({ promotion_id: promotionId }),
        ).toEqual([
            expect.objectContaining({
                hold_until: null,
                state: CouponUseState.Used,
            }),
        ]);
    });

    it('says so when there is nothing to use', async () => {
        const promotionId = await newCoupon({});
        const order = { promotionId, orderId: 'order_unknown' };
        expect(await coupons.use(shop.scope, order)).toBe(false);
        expect(
            await coupons.giveOrder(shop.scope, {
                ...order,
                cartId: 'cart_unknown',
                holdUntil: null,
            }),
        ).toBe(false);
    });

    it('frees a cart, but never the order that came from it', async () => {
        const promotionId = await newCoupon({ times_in_total: 1 });
        const cartId = `cart_${randomUUID()}`;
        await take(promotionId, somebody(), cartId);
        await coupons.giveBack(shop.scope, { promotionId, cartId });
        await take(promotionId, somebody(), cartId);
        await coupons.giveOrder(shop.scope, {
            promotionId,
            cartId,
            orderId: `order_${randomUUID()}`,
            holdUntil: LATER,
        });
        await coupons.giveBack(shop.scope, { promotionId, cartId });
        expect(await problemOf(take(promotionId, somebody()))).toEqual(USED);
    });
});

describe('taking again', () => {
    it('refuses or goes over the limit, and takes once', async () => {
        const promotionId = await newCoupon({ times_in_total: 1 });
        const cartId = `cart_${randomUUID()}`;
        const orderId = `order_${randomUUID()}`;
        const person = somebody();
        const again = {
            promotionId,
            orderId,
            cartId,
            code: CODE,
            person,
            holdUntil: null,
        };
        await take(promotionId, person, cartId);
        await coupons.giveOrder(shop.scope, {
            promotionId,
            cartId,
            orderId,
            holdUntil: LATER,
        });
        await coupons.giveBack(shop.scope, { promotionId, orderId });
        await take(promotionId, somebody());
        expect(
            await problemOf(
                coupons.takeAgain(shop.scope, {
                    ...again,
                    mayGoOverLimit: false,
                }),
            ),
        ).toEqual(USED);
        const late = { ...again, mayGoOverLimit: true };
        expect(await coupons.takeAgain(shop.scope, late)).toEqual({
            overLimit: true,
        });
        expect(await coupons.takeAgain(shop.scope, late)).toEqual({
            overLimit: false,
        });
        const { inTotal } = await coupons.countUse(promotionId, person);
        expect(inTotal).toBe(2);
    });
});

describe('after a refund', () => {
    const PAID_CENTS = 2500;
    let lastNumber = 760_000;

    async function usedOrder(state: OrderState = OrderState.PickedUp) {
        const promotionId = await newCoupon({
            times_in_total: 1,
            times_per_person: 1,
        });
        const person = somebody();
        const cartId = `cart_${randomUUID()}`;
        const orderId = `order_${randomUUID()}`;
        const payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        lastNumber += 1;
        await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderRecords({
                access_key: randomUUID(),
                channel: Channel.Site,
                order_id: orderId,
                placed_at: new Date(),
                state,
                visible_number: lastNumber,
                way_to_pay: WayToPay.Online,
            });
        const payment = await payments.createMolliePayments({
            amount_cents: PAID_CENTS,
            key: randomUUID(),
            order_id: orderId,
            outcome: PaymentOutcome.Booked,
            state: PaymentState.Paid,
        });
        await take(promotionId, person, cartId);
        await coupons.giveOrder(shop.scope, {
            cartId,
            holdUntil: null,
            orderId,
            promotionId,
        });
        await coupons.use(shop.scope, { orderId, promotionId });

        const refund = async (amountCents: number): Promise<string> => {
            const { id } = await payments.createRefundRecords({
                amount_cents: amountCents,
                key: randomUUID(),
                mollie_payment_id: payment.id,
                order_id: orderId,
                purpose: RefundPurpose.Order,
                requested_at: new Date(),
                source: RefundSource.Staff,
                state: RefundState.AtMollie,
                way: RefundWay.Online,
            });
            await settleUses(shop.scope, { orderId, refundId: id });
            return id;
        };
        return {
            again: (refundId: string) =>
                settleUses(shop.scope, { orderId, refundId }),
            chargeBack: () =>
                payments.createChargebacks({
                    amount_cents: PAID_CENTS,
                    charged_back_on: '2027-01-09',
                    mollie_id: `chb_${randomUUID()}`,
                    mollie_payment_id: payment.id,
                }),
            count: () => coupons.countUse(promotionId, person),
            fail: async (refundId: string) => {
                await payments.updateRefundRecords({
                    id: refundId,
                    state: RefundState.Failed,
                });
                await settleUses(shop.scope, { orderId, refundId });
            },
            orderId,
            promotionId,
            refund,
            states: async () =>
                (
                    await coupons.listCouponUses({ promotion_id: promotionId })
                ).map((use) => use.state),
            takeByOther: () => problemOf(take(promotionId, somebody())),
        };
    }

    const ONE = { byPerson: 1, inTotal: 1 };
    const NONE = { byPerson: 0, inTotal: 0 };

    it('comes back when everything is refunded, and only once', async () => {
        const order = await usedOrder();
        await order.refund(1000);
        expect(await order.count()).toEqual(ONE);
        const last = await order.refund(1500);
        expect(await order.count()).toEqual(NONE);
        await order.again(last);
        await order.again(last);
        expect(await order.states()).toEqual([CouponUseState.GivenBack]);
        expect(await order.takeByOther()).toBeNull();
        expect(await order.takeByOther()).toEqual(USED);
    });

    it('is not given back by a chargeback, before or after', async () => {
        const order = await usedOrder();
        await order.chargeBack();
        const part = await order.refund(1000);
        expect(await order.count()).toEqual(ONE);
        await order.again(part);
        expect(await order.states()).toEqual([CouponUseState.Used]);

        const refunded = await usedOrder();
        const whole = await refunded.refund(PAID_CENTS);
        await refunded.chargeBack();
        await refunded.again(whole);
        expect(await refunded.states()).toEqual([CouponUseState.GivenBack]);
    });

    it('counts again while a refund failed, and not after the next', async () => {
        const order = await usedOrder();
        const first = await order.refund(PAID_CENTS);
        await order.fail(first);
        await order.fail(first);
        expect(await order.states()).toEqual([CouponUseState.Used]);
        await order.refund(PAID_CENTS);
        expect(await order.states()).toEqual([CouponUseState.GivenBack]);
    });

    it('stays free when the refund of a cancelled order fails', async () => {
        const order = await usedOrder(OrderState.CancelRequested);
        await coupons.giveBack(shop.scope, {
            orderId: order.orderId,
            promotionId: order.promotionId,
        });
        const refundId = await order.refund(PAID_CENTS);
        await order.fail(refundId);
        expect(await order.states()).toEqual([CouponUseState.GivenBack]);
    });
});
