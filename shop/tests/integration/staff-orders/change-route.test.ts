import { randomUUID } from 'node:crypto';

import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { addCoupon } from '../../../apps/medusa/src/workflows/cart/add-coupon.ts';
import { addPackage } from '../../../apps/medusa/src/workflows/cart/add-package.ts';
import { makeCart } from '../../../apps/medusa/src/workflows/cart/make-cart.ts';
import { setDetails } from '../../../apps/medusa/src/workflows/cart/set-details.ts';
import {
    ChangeBody,
    PreviewChangeBody,
    startChangePreview,
    startChanging,
} from '../../../apps/medusa/src/workflows/staff-orders/confirm-change.ts';
import { readOrder } from '../../../apps/medusa/src/workflows/staff-orders/read/read-order.ts';
import {
    changePriceRule,
    makeCoupon,
    makeDish,
    type MadePackage,
    makePackage,
    unpublish,
} from '../cart/cart-shop.ts';
import type { MadeProduct } from '../catalogue/catalogue.ts';
import { makeStaff } from '../customers/invented-owner.ts';
import { inventStaff, problemOf } from '../money/invented-order.ts';
import { guest, inputFor, nextTime, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    askerOf,
    codeOf,
    type InventedPerson,
    questionOf,
} from './asker.ts';
import { entering, type Entering, PIET, soup } from './entering.ts';

let shop: StartedShop;
let dish: MadeProduct;
let salad: MadeProduct;
let noor: InventedPerson;
let desk: Entering;

const enteredOrder = (changes: Record<string, unknown> = {}) =>
    desk.enter({ dishes: [soup(dish.productId)], ...changes });

const change = (orderId: string, body: unknown) =>
    startChanging(shop.scope, askerOf(noor), orderId, ChangeBody.parse(body));

const linesOf = async (work: Promise<unknown>): Promise<string> =>
    questionOf(await problemOf(work)).lines.join(' ');

async function wantedChange(
    orderId: string,
    pieces: number,
    more: Record<string, unknown> = {},
) {
    const { lines, state } = await readOrder(shop.scope, orderId);
    const wanted = PreviewChangeBody.parse({
        lines: [{ lineId: lines[0]?.id ?? '', pieces }],
        ...more,
    });
    const preview = await startChangePreview(
        shop.scope,
        askerOf(noor),
        orderId,
        wanted,
    );
    return {
        body: {
            ...wanted,
            previewKey: preview.key,
            seenState: state,
            work: 'order',
        },
        preview,
    };
}

async function payOnline(orderId: string): Promise<void> {
    const { amounts } = await readOrder(shop.scope, orderId);
    await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .createMolliePayments({
            amount_cents: amounts.total.netCents,
            key: randomUUID(),
            made_at: new Date(),
            order_id: orderId,
            outcome: PaymentOutcome.Booked,
            paid_at: new Date(),
            state: PaymentState.Paid,
        });
}

async function cartWith(
    { itemIds, packageId }: MadePackage,
): Promise<string> {
    const { scope } = shop;
    const { cartId } = (await makeCart(scope).run({ input: guest() }))
        .result;
    await addPackage(scope).run({
        input: {
            ...guest(),
            cartId,
            items: itemIds.map((itemId) => ({ choices: [], itemId })),
            packageId,
            pieces: 1,
        },
    });
    await setDetails(scope).run({
        input: {
            ...guest(),
            cartId,
            details: {
                email: 'anna@example.test',
                firstName: 'Anna',
                phone: '0612345678',
                pickup: nextTime(),
            },
        },
    });
    return cartId;
}

beforeAll(async () => {
    shop = await startShop();
    dish = await makeDish(shop.scope, 'Soep', 5.5);
    salad = await makeDish(shop.scope, 'Salade', 5.5);
    noor = await inventStaff(shop.scope, Role.Owner);
    desk = entering(shop.scope, noor);
});

afterAll(() => shop.stop());

describe('changing an order that is paid in the shop', () => {
    it.each([
        [1, 'cheaper'],
        [3, 'dearer'],
    ])('collects the new amount with %i', async (pieces) => {
        const orderId = await enteredOrder();
        const { body, preview } = await wantedChange(orderId, pieces);
        const question = await problemOf(change(orderId, body));
        expect(questionOf(question).lines.join(' ')).toContain(
            'Te betalen bij het afhalen',
        );
        const after = await change(orderId, codeOf(question));
        expect(after.toCollectCents).toBe(preview.new.total.netCents);
        expect(after.lines[0]?.pieces).toBe(pieces);
    });
});

describe('changing an order that is paid online', () => {
    it('stays valid and shows what is left to receive', async () => {
        const orderId = await enteredOrder();
        await payOnline(orderId);
        const { body, preview } = await wantedChange(orderId, 3);
        expect(preview.differenceCents).toBe(550);
        const question = await problemOf(change(orderId, body));
        const after = await change(orderId, codeOf(question));
        expect(after).toMatchObject({
            state: OrderState.Received,
            toCollectCents: 550,
        });
        expect(after.payState).not.toBe(PayState.Refunded);
    });

    it('says that the amount stays the same', async () => {
        const orderId = await enteredOrder();
        await payOnline(orderId);
        const { body, preview } = await wantedChange(orderId, 1, {
            newDishes: [soup(salad.productId, 1)],
        });
        expect(preview.differenceCents).toBe(0);
        expect(await linesOf(change(orderId, body))).toContain(
            'Het bedrag blijft gelijk.',
        );
    });

    it('needs an email address for a link or a mail', async () => {
        const orderId = await enteredOrder();
        await payOnline(orderId);
        const byLink = await wantedChange(orderId, 3, {
            payDifference: WayToPay.Online,
        });
        const told = await wantedChange(orderId, 3);
        for (const body of [
            byLink.body,
            { ...told.body, tellCustomer: true },
        ]) {
            expect(await problemOf(change(orderId, body))).toMatchObject({
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ field: 'email' }] },
            });
        }
    });
});

describe('changing an order that waits for payment', () => {
    it('says that a new link goes out and the old one closes', async () => {
        const orderId = await enteredOrder({
            contact: { ...PIET, email: 'piet@example.test' },
            way: WayToPay.Online,
        });
        const { body } = await wantedChange(orderId, 3);
        expect(body.seenState).toBe(OrderState.WaitingForPayment);
        expect(await linesOf(change(orderId, body))).toContain(
            'De oude link sluit.',
        );
    });
});

describe('changing a package', () => {
    it('tells that the discount ends, with the new total', async () => {
        const lunch = await makePackage(
            shop.scope,
            [
                [dish.productId, 1],
                [salad.productId, 1],
            ],
            200,
        );
        const orderId = await enteredOrder({
            dishes: [],
            packages: [
                {
                    items: lunch.itemIds.map((itemId) => ({
                        choices: [],
                        itemId,
                    })),
                    packageId: lunch.packageId,
                    pieces: 1,
                },
            ],
        });
        const { body, preview } = await wantedChange(orderId, 0);
        expect(preview.lostPackages).toMatchObject([{ savingCents: 200 }]);
        expect(preview.new.total.netCents).toBe(550);
        expect(await linesOf(change(orderId, body))).toContain(
            'is niet meer compleet',
        );
    });

    it('never gives a saving back that was lost before ordering', async () => {
        const { scope } = shop;
        const gone = await makePackage(
            scope,
            [
                [dish.productId, 1],
                [salad.productId, 1],
            ],
            200,
        );
        const cartId = await cartWith(gone);
        await unpublish(scope, gone.packageId);
        const { orderId } = await place(scope, await inputFor(scope, cartId));
        const { amounts } = await readOrder(scope, orderId);
        expect(amounts.total.netCents).toBe(1100);

        const { preview } = await wantedChange(orderId, 1, {
            newDishes: [soup(dish.productId, 1)],
        });
        expect(preview.differenceCents).toBe(550);
        expect(preview.new.total.netCents).toBe(1650);
        expect(preview.new.packages).toMatchObject([{ savingCents: 0 }]);
    });

    it('keeps a saving that a coupon left no room for', async () => {
        const { scope } = shop;
        const lunch = await makePackage(
            scope,
            [
                [dish.productId, 1],
                [salad.productId, 1],
            ],
            200,
        );
        const { code } = await makeCoupon(scope, await makeStaff(scope), {
            discount: { amountCents: 1100, kind: DiscountKind.Fixed },
        });
        const cartId = await cartWith(lunch);
        await addCoupon(scope).run({ input: { ...guest(), cartId, code } });
        const { orderId } = await place(scope, await inputFor(scope, cartId));
        const { amounts } = await readOrder(scope, orderId);
        expect(amounts.total.netCents).toBe(0);

        const { preview } = await wantedChange(orderId, 1, {
            newDishes: [soup(dish.productId, 1)],
        });
        expect(preview.new.total.netCents).toBe(350);
        expect(preview.new.packages).toMatchObject([{ savingCents: 200 }]);
    });

    it('keeps the price rule with which it was sold', async () => {
        const { scope } = shop;
        const lunch = await makePackage(
            scope,
            [
                [dish.productId, 1],
                [salad.productId, 1],
            ],
            200,
        );
        const cartId = await cartWith(lunch);
        await changePriceRule(scope, lunch, PriceRule.Percent, 1000);
        const { orderId } = await place(scope, await inputFor(scope, cartId));
        await changePriceRule(scope, lunch, PriceRule.FixedDiscount, 500);

        const { preview } = await wantedChange(orderId, 1, {
            newDishes: [soup(dish.productId, 1)],
        });
        expect(preview.differenceCents).toBe(550);
        expect(preview.new.packages).toMatchObject([{ savingCents: 110 }]);
    });
});

describe('a change that does not fit any more', () => {
    it('refuses an old preview', async () => {
        const orderId = await enteredOrder();
        const old = await wantedChange(orderId, 3);
        const { body } = await wantedChange(orderId, 1);
        await change(orderId, codeOf(await problemOf(change(orderId, body))));
        expect((await problemOf(change(orderId, old.body)))?.code).toBe(
            ProblemCode.ChangedMeanwhile,
        );
    });

    it('refuses another state than the owner saw', async () => {
        const orderId = await enteredOrder();
        const { body } = await wantedChange(orderId, 1);
        const seenState = OrderState.Preparing;
        expect(
            (await problemOf(change(orderId, { ...body, seenState })))?.code,
        ).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('changing contact details', () => {
    const contact = { ...PIET, firstName: 'Bep', phone: '0600000021' };
    const seen = { seenState: OrderState.Received, work: 'contact' };

    it('changes only this order', async () => {
        const [one, other] = [await enteredOrder(), await enteredOrder()];
        const question = await problemOf(change(one, { ...seen, contact }));
        expect(questionOf(question).lines).toContain(
            'Dit wijzigt alleen deze bestelling.',
        );
        const after = await change(one, codeOf(question));
        expect(after.contact).toMatchObject({
            firstName: 'Bep',
            phone: '0600000021',
        });
        const { contact: untouched } = await readOrder(shop.scope, other);
        expect(untouched.firstName).toBe('Piet');
    });

    it('refuses a number that cannot be right before asking', async () => {
        const wrong = { ...contact, phone: '12' };
        const orderId = await enteredOrder();
        expect(
            (await problemOf(change(orderId, { ...seen, contact: wrong })))
                ?.code,
        ).toBe(ProblemCode.InvalidPhone);
    });
});
