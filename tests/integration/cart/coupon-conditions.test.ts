import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { COUPONS_MODULE } from '@minomarkt/medusa/src/modules/coupons/index';
import type { CouponsService } from '@minomarkt/medusa/src/modules/coupons/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CouponConditions } from '@minomarkt/shared/shapes/coupon';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    CouponUseState,
    DepositMode,
    OrderState,
    PaymentOutcome,
    PaymentState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { accountsOf, newAddress } from '../account/accounts.ts';
import type { MadeProduct } from '../catalogue/catalogue.ts';
import { makeCategory } from '../catalogue/catalogue.ts';
import { makeStaff } from '../customers/invented-owner.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    type MadePackage,
    makeCoupon,
    makeDish,
    makePackage,
    putOnOffer,
    saveSetting,
    setCampaign,
    TEN_PERCENT,
    THREE_EUROS,
    Visitor,
} from './cart-shop.ts';

const KINDS = [
    ['a percentage', TEN_PERCENT],
    ['a fixed amount', THREE_EUROS],
] as const;

const WELCOME_MINIMUM = 1500;
const SETTINGS_ARE_KEPT = 15_000;

let shop: StartedShop;
let owner: StaffPerson;
let grill: MadeProduct;
let toast: MadeProduct;
let soup: MadeProduct;
let offered: MadeProduct;
let bottle: MadeProduct;
let lunch: MadePackage;
let soupCategoryId: string;
let welcome: { readonly code: string; readonly id: string };

function coupon(
    conditions: Partial<CouponConditions> = {},
    discount: (typeof KINDS)[number][1] = TEN_PERCENT,
) {
    return makeCoupon(shop.scope, owner, { conditions, discount });
}

async function cartWith(
    dishes: readonly (readonly [MadeProduct, number])[],
    customerId?: string,
): Promise<Visitor> {
    const visitor = await Visitor.withCart(shop, customerId);
    for (const [{ productId }, pieces] of dishes) {
        await visitor.order(productId, pieces);
    }
    return visitor;
}

async function newMember(points = 0): Promise<{ email: string; id: string }> {
    const email = newAddress();
    const id = await accountsOf(shop).makeAccount(email);
    if (points > 0) {
        await shop.scope.resolve<PointsService>(POINTS_MODULE).add(shop.scope, {
            customerId: id,
            expiresAt: null,
            key: crypto.randomUUID(),
            orderId: null,
            person: owner.id,
            points,
            reason: 'Verzonnen',
        });
    }
    return { email, id };
}

async function payOrderOf(email: string): Promise<void> {
    const orderId = `order_${crypto.randomUUID()}`;
    await shop.scope.resolve<OrdersService>(ORDERS_MODULE).createOrderRecords({
        access_key: crypto.randomUUID(),
        channel: Channel.Site,
        email_key: personKeys({ email }).emailKey ?? null,
        order_id: orderId,
        placed_at: new Date(),
        state: OrderState.Received,
        visible_number: 800_001,
        way_to_pay: WayToPay.Online,
    });
    await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .createMolliePayments({
            amount_cents: 2000,
            order_id: orderId,
            outcome: PaymentOutcome.Booked,
            state: PaymentState.Paid,
        });
}

beforeAll(async () => {
    shop = await startShop();
    const { scope } = shop;
    owner = await makeStaff(scope);
    welcome = await makeCoupon(scope, owner, {
        conditions: { minimumCents: WELCOME_MINIMUM },
        isWelcome: true,
    });
    await saveSetting(scope, SettingGroup.Welcome, {
        enabled: true,
        promotionId: welcome.id,
    });
    await saveSetting(scope, SettingGroup.Ordering, {
        depositMode: DepositMode.Separate,
    });
    soupCategoryId = await makeCategory(scope);
    grill = await makeDish(scope, 'Grill', 12.45);
    toast = await makeDish(scope, 'Toast', 7.95);
    soup = await makeDish(scope, 'Soep', 5.5, {
        categoryIds: [soupCategoryId],
    });
    offered = await makeDish(scope, 'Aanbieding', 7.95);
    await putOnOffer(scope, offered, 6.49);
    bottle = await makeDish(scope, 'Fles', 3, {
        details: { deposit_cents: 25 },
    });
    lunch = await makePackage(
        scope,
        [
            [toast.productId, 1],
            [soup.productId, 1],
        ],
        200,
    );
});

afterAll(() => shop.stop());

describe.each(KINDS)('a coupon with %s', (_name, discount) => {
    it('applies in any mix of capitals', async () => {
        const { code } = await coupon({}, discount);
        const visitor = await cartWith([[grill, 1]]);
        const cart = await visitor.change('coupon', {
            code: ` ${code.toLowerCase()} `,
        });
        expect(cart.coupons).toMatchObject([
            { code, pieces: null, welcome: false },
        ]);
        expect(cart.coupons[0]?.savingCents).toBeGreaterThan(0);
        expect(cart.amounts.total.couponCents).toBe(
            cart.coupons[0]?.savingCents,
        );
        expect(await visitor.codeOf('coupon', { code })).toBe(
            ProblemCode.CouponAlreadyAdded,
        );
    });

    it('is unknown when it does not exist or is off', async () => {
        const { code, id } = await coupon({}, discount);
        await shop.scope
            .resolve(Modules.PROMOTION)
            .updatePromotions({ id, status: PromotionStatus.INACTIVE });
        const visitor = await cartWith([[grill, 1]]);
        expect(await visitor.codeOf('coupon', { code })).toBe(
            ProblemCode.CouponUnknown,
        );
        expect(
            await visitor.refused('coupon', { code: 'BESTAATNIET' }),
        ).toMatchObject({
            cart: { count: 1, coupons: [] },
            problem: {
                code: ProblemCode.CouponUnknown,
                values: { code: 'BESTAATNIET' },
            },
        });
    });

    it('counts only between its start and its end', async () => {
        const visitor = await cartWith([[grill, 1]]);
        for (const [period, moment] of [
            [{ starts_at: new Date(Date.now() + 86_400_000) }, 'before'],
            [{ ends_at: new Date(Date.now() - 60_000) }, 'after'],
        ] as const) {
            const { code, id } = await coupon({}, discount);
            await setCampaign(shop.scope, id, period);
            const { problem } = await visitor.refused('coupon', { code });
            expect(problem).toEqual({
                code: ProblemCode.CouponExpired,
                values: { code, moment },
            });
        }
    });

    it('has a minimum and a maximum, both reached exactly', async () => {
        const visitor = await cartWith([[soup, 2]]);
        const refusalOf = async (conditions: Partial<CouponConditions>) => {
            const { code } = await coupon(conditions, discount);
            return visitor.codeOf('coupon', { code });
        };
        expect(await refusalOf({ minimumCents: 1101 })).toBe(
            ProblemCode.CouponMinimum,
        );
        expect(await refusalOf({ maximumCents: 1099 })).toBe(
            ProblemCode.CouponMaximum,
        );
        const { code } = await coupon(
            { maximumCents: 1100, minimumCents: 1100 },
            discount,
        );
        const cart = await visitor.change('coupon', { code });
        expect(cart.coupons).toHaveLength(1);
    });

    it('is used up in total and per person', async () => {
        const { email, id: customerId } = await newMember();
        const visitor = await cartWith([[grill, 1]], customerId);
        const uses = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
        const inTotal = await coupon({ timesInTotal: 1 }, discount);
        const perPerson = await coupon({ timesPerPerson: 1 }, discount);
        await uses.createCouponUses([
            {
                cart_id: `cart_${crypto.randomUUID()}`,
                email_key: crypto.randomUUID(),
                promotion_id: inTotal.id,
                state: CouponUseState.Used,
            },
            {
                cart_id: `cart_${crypto.randomUUID()}`,
                email_key: personKeys({ email }).emailKey ?? null,
                promotion_id: perPerson.id,
                state: CouponUseState.Used,
            },
        ]);
        for (const { code } of [inTotal, perPerson]) {
            expect(await visitor.codeOf('coupon', { code })).toBe(
                ProblemCode.CouponUsed,
            );
        }
        const other = await cartWith([[grill, 1]]);
        const cart = await other.change('coupon', { code: perPerson.code });
        expect(cart.coupons).toHaveLength(1);
    });

    it('leaves with a new address only when it judges the person', async () => {
        const email = newAddress();
        const general = await coupon({}, discount);
        const perPerson = await coupon({ timesPerPerson: 1 }, discount);
        await shop.scope
            .resolve<CouponsService>(COUPONS_MODULE)
            .createCouponUses({
                cart_id: `cart_${crypto.randomUUID()}`,
                email_key: personKeys({ email }).emailKey ?? null,
                promotion_id: perPerson.id,
                state: CouponUseState.Used,
            });
        for (const [{ code }, codes] of [
            [general, [general.code]],
            [perPerson, []],
        ] as const) {
            const visitor = await cartWith([[grill, 1]]);
            await visitor.change('coupon', { code });
            const cart = await visitor.change('details', {
                details: { email },
            });
            expect(cart.coupons.map((one) => one.code)).toEqual(codes);
        }
    });

    it('stands alone and keeps out the next one', async () => {
        const alone = await coupon({ standsAlone: true }, discount);
        const normal = await coupon({}, discount);
        const visitor = await cartWith([[grill, 1]]);
        await visitor.change('coupon', { code: alone.code });
        const { cart, problem } = await visitor.refused('coupon', {
            code: normal.code,
        });
        expect(problem).toEqual({
            code: ProblemCode.CouponStandsAlone,
            values: { code: alone.code },
        });
        expect(cart?.coupons.map(({ code }) => code)).toEqual([alone.code]);
    });

    it('stands alone and takes the place of the others', async () => {
        const first = await coupon({}, discount);
        const second = await coupon({}, discount);
        const alone = await coupon({ standsAlone: true }, discount);
        const next = await coupon({ standsAlone: true }, discount);
        const visitor = await cartWith([[grill, 2]]);
        await visitor.change('coupon', { code: first.code });
        await visitor.change('coupon', { code: second.code });
        const cart = await visitor.change('coupon', { code: alone.code });
        const goneFor = (name: string, code: string) => ({
            name,
            problem: { code: ProblemCode.CouponStandsAlone, values: { code } },
            subject: 'coupon',
        });
        expect(cart.coupons.map(({ code }) => code)).toEqual([alone.code]);
        expect(cart.changes).toEqual([
            goneFor(first.code, alone.code),
            goneFor(second.code, alone.code),
        ]);
        const after = await visitor.change('coupon', { code: next.code });
        expect(after.coupons.map(({ code }) => code)).toEqual([next.code]);
        expect(after.changes).toEqual([goneFor(alone.code, next.code)]);
        expect((await visitor.read()).changes).toEqual([]);
    });

    it('waits outside the cart for the address of a guest', async () => {
        const normal = await coupon({}, discount);
        const alone = await coupon(
            { allowedEmails: ['*@example.test'], standsAlone: true },
            discount,
        );
        const visitor = await cartWith([[grill, 1]]);
        await visitor.change('coupon', { code: normal.code });
        const { cart, problem } = await visitor.refused('coupon', {
            code: alone.code,
        });
        expect(problem).toEqual({
            code: ProblemCode.CouponEmail,
            values: { address: 'missing', code: alone.code },
        });
        expect(cart?.coupons.map(({ code }) => code)).toEqual([normal.code]);

        const { email, id: customerId } = await newMember(100);
        const own = await coupon(
            { allowedEmails: [email], standsAlone: true },
            discount,
        );
        const member = await cartWith([[grill, 2]], customerId);
        await member.change('points', { points: 100 });
        const taken = await member.change('coupon', { code: own.code });
        expect(taken.coupons.map(({ code }) => code)).toEqual([own.code]);
        expect(taken.points?.spent).toBe(0);
    });

    it('leaves the others when it does not count itself', async () => {
        const normal = await coupon({}, discount);
        const alone = await coupon(
            { minimumCents: 90_000, standsAlone: true },
            discount,
        );
        const visitor = await cartWith([[grill, 1]]);
        await visitor.change('coupon', { code: normal.code });
        const { cart, problem } = await visitor.refused('coupon', {
            code: alone.code,
        });
        expect(problem.code).toBe(ProblemCode.CouponMinimum);
        expect(cart?.coupons.map(({ code }) => code)).toEqual([normal.code]);
    });

    it('is refused when none of its dishes is in the cart', async () => {
        const visitor = await cartWith([[grill, 1]]);
        for (const conditions of [
            { onlyDishIds: [toast.productId] },
            { onlyCategoryIds: [soupCategoryId] },
        ]) {
            const { code } = await coupon(conditions, discount);
            expect(await visitor.codeOf('coupon', { code })).toBe(
                ProblemCode.CouponNotForThese,
            );
        }
    });

    it('is for certain email addresses, also with a star', async () => {
        const { email, id: customerId } = await newMember();
        const own = await coupon({ allowedEmails: [email] }, discount);
        const everybody = await coupon(
            { allowedEmails: ['*@example.test'] },
            discount,
        );
        const others = await coupon(
            { allowedEmails: ['*@example.com'] },
            discount,
        );
        const member = await cartWith([[grill, 1]], customerId);
        await member.change('coupon', { code: own.code });
        const cart = await member.change('coupon', { code: everybody.code });
        expect(cart.coupons).toHaveLength(2);
        const { problem } = await member.refused('coupon', {
            code: others.code,
        });
        expect(problem).toEqual({
            code: ProblemCode.CouponEmail,
            values: { address: 'other', code: others.code },
        });
    });

    it('waits without a discount for the address of a guest', async () => {
        const { code } = await coupon(
            { allowedEmails: ['*@example.test'] },
            discount,
        );
        const guest = await cartWith([[grill, 1]]);
        const cart = await guest.change('coupon', { code });
        expect(cart.coupons).toMatchObject([{ code, savingCents: 0 }]);
        expect(cart.changes).toEqual([]);
        const without = await guest.remove('coupon', { code });
        expect(without).toMatchObject({ changes: [], coupons: [] });
    });
});

describe('what a coupon counts for', () => {
    it.each([
        ['offers', () => ({ notWithOffers: true })],
        ['a dish', () => ({ notDishIds: [offered.productId] })],
    ] as const)(
        'a percentage skips %s, a fixed amount refuses',
        async (_name, conditionsOf) => {
            const visitor = await cartWith([
                [grill, 1],
                [offered, 1],
            ]);
            const conditions = conditionsOf();
            const percent = await coupon(conditions);
            const cart = await visitor.change('coupon', {
                code: percent.code,
            });
            expect(cart.coupons).toMatchObject([
                { code: percent.code, savingCents: 124 },
            ]);
            const fixed = await coupon(conditions, THREE_EUROS);
            expect(await visitor.codeOf('coupon', { code: fixed.code })).toBe(
                'notWithOffers' in conditions
                    ? ProblemCode.CouponNotOnOffer
                    : ProblemCode.CouponNotForAll,
            );
        },
    );

    it('refuses a percentage when there are only offers', async () => {
        const { code } = await coupon({ notWithOffers: true });
        const visitor = await cartWith([[offered, 2]]);
        expect(await visitor.codeOf('coupon', { code })).toBe(
            ProblemCode.CouponNotOnOffer,
        );
    });

    it('refuses a fixed amount for a category that is left out', async () => {
        const conditions = { notCategoryIds: [soupCategoryId] };
        const fixed = await coupon(conditions, THREE_EUROS);
        const percent = await coupon(conditions);
        const visitor = await cartWith([
            [grill, 1],
            [soup, 1],
        ]);
        expect(await visitor.codeOf('coupon', { code: fixed.code })).toBe(
            ProblemCode.CouponNotForAll,
        );
        const cart = await visitor.change('coupon', { code: percent.code });
        expect(cart.coupons[0]?.savingCents).toBe(124);
    });

    it('needs one chosen dish, a fixed amount then takes all', async () => {
        const conditions = { onlyDishIds: [soup.productId] };
        const visitor = await cartWith([
            [grill, 1],
            [soup, 1],
        ]);
        const percent = await coupon(conditions);
        const first = await visitor.change('coupon', { code: percent.code });
        expect(first.coupons[0]?.savingCents).toBe(55);
        await visitor.remove('coupon', { code: percent.code });
        const fixed = await coupon(conditions, THREE_EUROS);
        const second = await visitor.change('coupon', { code: fixed.code });
        expect(second.coupons[0]?.savingCents).toBe(300);
        expect(
            second.amounts.lines.every(({ couponCents }) => couponCents > 0),
        ).toBe(true);
    });

    it('counts for a number of items and says for how many', async () => {
        const { code } = await coupon({ maximumPieces: 2 });
        const visitor = await cartWith([
            [grill, 1],
            [toast, 3],
        ]);
        const cart = await visitor.change('coupon', { code });
        expect(cart.coupons).toMatchObject([
            { code, pieces: 2, savingCents: 204 },
        ]);
    });

    it('compares its minimum without the deposit', async () => {
        const visitor = await cartWith([[bottle, 4]]);
        const above = await coupon({ minimumCents: 1201 });
        expect(await visitor.codeOf('coupon', { code: above.code })).toBe(
            ProblemCode.CouponMinimum,
        );
        const exact = await coupon({ minimumCents: 1200 });
        const cart = await visitor.change('coupon', { code: exact.code });
        expect(cart.amounts).toMatchObject({
            depositCents: 100,
            goodsCents: 1200,
        });
        expect(cart.coupons[0]?.savingCents).toBe(120);
    });

    it('names a coupon that fell below its minimum once', async () => {
        const { code } = await coupon({ minimumCents: 2000 });
        const visitor = await cartWith([
            [grill, 1],
            [toast, 1],
        ]);
        const full = await visitor.change('coupon', { code });
        const line = full.lines.find(({ name }) => name === 'Toast');
        const cart = await visitor.remove(`lines/${line?.id}`);
        expect(cart.coupons).toEqual([]);
        expect(cart.changes).toEqual([
            {
                name: code,
                problem: {
                    code: ProblemCode.CouponMinimum,
                    values: { amountCents: 2000, code },
                },
                subject: 'coupon',
            },
        ]);
        expect((await visitor.read()).changes).toEqual([]);
    });
});

describe('a coupon next to points and a package', () => {
    it('gives lines that add up to the total', async () => {
        const { id: customerId } = await newMember(200);
        const visitor = await cartWith(
            [
                [grill, 1],
                [bottle, 1],
            ],
            customerId,
        );
        await visitor.orderPackage(lunch);
        const { code } = await coupon();
        await visitor.change('coupon', { code });
        const cart = await visitor.change('points', { points: 100 });
        const { amounts } = cart;
        expect(cart.packages).toMatchObject([
            { dishesCents: 1345, savingCents: 200, totalCents: 1145 },
        ]);
        expect(cart.points).toMatchObject({
            balance: 200,
            spent: 100,
        });
        expect(amounts.total.netCents).toBe(
            [...cart.lines, ...cart.packages].reduce(
                (sum, { totalCents }) => sum + totalCents,
                0,
            ) +
                amounts.depositCents -
                (cart.coupons[0]?.savingCents ?? 0) -
                500,
        );
    });

    it('takes points out for a code that stands alone', async () => {
        const { id: customerId } = await newMember(200);
        const visitor = await cartWith([[grill, 2]], customerId);
        await visitor.change('points', { points: 100 });
        const { code } = await coupon({ standsAlone: true });
        const cart = await visitor.change('coupon', { code });
        expect(cart.points).toMatchObject({ balance: 200, spent: 0 });
        expect(cart.changes).toEqual([
            {
                name: 'points',
                problem: {
                    code: ProblemCode.CouponStandsAlone,
                    values: { code },
                },
                subject: 'coupon',
            },
        ]);
        expect(await visitor.codeOf('points', { points: 100 })).toBe(
            ProblemCode.CouponStandsAlone,
        );
    });

    it('refuses points that cannot be spent', async () => {
        const { id: customerId } = await newMember(60);
        const visitor = await cartWith([[grill, 1]], customerId);
        const refusalOf = (points: number) =>
            visitor.codeOf('points', { points });
        expect(await refusalOf(49)).toBe(ProblemCode.PointsMinimum);
        expect(await refusalOf(61)).toBe(ProblemCode.PointsTooFew);
        const cart = await visitor.read();
        expect(cart.points).toMatchObject({ spendable: 60, spent: 0 });
        const guest = await cartWith([[grill, 1]]);
        expect(await guest.statusOfPost('points', { points: 60 })).toBe(401);
    });
});

describe('the welcome offer', () => {
    it('waits in an empty cart for the first order', async () => {
        const visitor = await cartWith([]);
        expect(await visitor.change('welcome')).toMatchObject({
            changes: [],
            coupons: [],
            welcome: { applied: false, remembered: true },
        });
        expect((await visitor.read()).welcome.remembered).toBe(true);
        const cart = await visitor.order(grill.productId, 2);
        expect(cart.coupons).toMatchObject([
            { code: welcome.code, welcome: true },
        ]);
        expect(cart.welcome).toMatchObject({ applied: true, remembered: true });
    });

    it('comes, goes below the minimum and comes back', async () => {
        const visitor = await cartWith([[grill, 1]]);
        const low = await visitor.change('welcome');
        expect(low).toMatchObject({
            coupons: [],
            welcome: { applied: false, remembered: true },
        });
        const high = await visitor.order(grill.productId);
        expect(high.coupons).toMatchObject([
            { code: welcome.code, welcome: true },
        ]);
        const [line] = high.lines;
        const lowAgain = await visitor.change(`lines/${line?.id}`, {
            pieces: 1,
        });
        expect(lowAgain).toMatchObject({
            changes: [
                {
                    name: welcome.code,
                    problem: { code: ProblemCode.CouponMinimum },
                },
            ],
            coupons: [],
        });
        expect(lowAgain.welcome.remembered).toBe(true);
        const back = await visitor.change(`lines/${line?.id}`, { pieces: 2 });
        expect(back.welcome.applied).toBe(true);
    });

    it('stays away after it was taken off by hand', async () => {
        const visitor = await cartWith([[grill, 2]]);
        await visitor.change('welcome');
        const without = await visitor.remove('coupon', {
            code: welcome.code,
        });
        expect(without).toMatchObject({
            changes: [],
            coupons: [],
            welcome: { remembered: false },
        });
        expect((await visitor.order(grill.productId)).coupons).toEqual([]);
    });

    it('stays away after a code that stands alone replaced it', async () => {
        const visitor = await cartWith([[grill, 2]]);
        await visitor.change('welcome');
        const { code } = await coupon({ standsAlone: true });
        const replaced = await visitor.change('coupon', { code });
        expect(replaced.changes).toMatchObject([
            {
                name: welcome.code,
                problem: { code: ProblemCode.CouponStandsAlone },
            },
        ]);
        const cart = await visitor.remove('coupon', { code });
        expect(cart).toMatchObject({
            changes: [],
            coupons: [],
            welcome: { applied: false, remembered: false },
        });
    });

    it('does not come next to an own coupon or points', async () => {
        const { id: customerId } = await newMember(100);
        const withCode = await cartWith([[grill, 2]], customerId);
        const { code } = await coupon();
        await withCode.change('coupon', { code });
        const own = await withCode.change('welcome');
        expect(own.coupons.map((applied) => applied.code)).toEqual([code]);
        expect(own.welcome).toMatchObject({ applied: false, remembered: true });

        const { id: otherId } = await newMember(100);
        const withPoints = await cartWith([[grill, 2]], otherId);
        await withPoints.change('points', { points: 100 });
        const spent = await withPoints.change('welcome');
        expect(spent.points?.spent).toBe(100);
        expect(spent.welcome.applied).toBe(false);
        const back = await withPoints.change('points', { points: 0 });
        expect(back.welcome.applied).toBe(true);
    });

    it('stays once it is there, when it does not stand alone', async () => {
        const { id: customerId } = await newMember(100);
        const visitor = await cartWith([[grill, 2]], customerId);
        await visitor.change('welcome');
        const { code } = await coupon();
        const both = await visitor.change('coupon', { code });
        expect(both.coupons.map((applied) => applied.code)).toEqual([
            welcome.code,
            code,
        ]);
        const cart = await visitor.change('points', { points: 100 });
        expect(cart.welcome.applied).toBe(true);
        expect(cart.points?.spent).toBe(100);
    });

    it('is not for a person with a paid order', async () => {
        const { email, id: customerId } = await newMember();
        await payOrderOf(email);
        const visitor = await cartWith([[grill, 2]], customerId);
        const cart = await visitor.change('welcome');
        expect(cart.welcome.applied).toBe(false);
        expect(await visitor.codeOf('coupon', { code: welcome.code })).toBe(
            ProblemCode.CouponUsed,
        );
    });

    it('is refused once the shop switched it off', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const [setting] = await system.listSettings({
            group: SettingGroup.Welcome,
        });
        await system.updateSettings({
            content: { enabled: false, promotionId: welcome.id },
            id: setting?.id ?? '',
        });
        const early = await cartWith([[grill, 2]]);
        await vi.waitFor(
            async () => {
                expect(await early.codeOf('welcome')).toBe(
                    ProblemCode.NotFound,
                );
            },
            { interval: 500, timeout: SETTINGS_ARE_KEPT },
        );
        const visitor = await cartWith([[grill, 2]]);
        expect(await visitor.codeOf('welcome')).toBe(ProblemCode.NotFound);
        const cart = await visitor.read();
        expect(cart.coupons).toEqual([]);
        expect(cart.welcome).toEqual({ applied: false, remembered: false });
    });
});
