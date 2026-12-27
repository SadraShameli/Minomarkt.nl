import { randomUUID } from 'node:crypto';

import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import {
    PayMethod,
    TotalChangeKind,
    TotalChangeSubject,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, RefusalKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { personKeys } from '@minomarkt/medusa/src/lib/person-key';
import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import { PEOPLE_MODULE } from '@minomarkt/medusa/src/modules/people/index';
import type { PeopleService } from '@minomarkt/medusa/src/modules/people/service';
import {
    readMessages,
    saveMessages,
} from '@minomarkt/medusa/src/workflows/account/save-messages';
import { setDetails } from '@minomarkt/medusa/src/workflows/cart/set-details';
import { accountsOf, newAddress } from '../account/accounts.ts';
import {
    choicesOf,
    dishesOf,
    type MadeGroup,
    type MadeProduct,
    makeGroup,
    makeTerm,
} from '../catalogue/catalogue.ts';
import { makeStaff } from '../customers/invented-owner.ts';
import { guest, inputFor, nextTime, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    changePriceRule,
    makeCoupon,
    makeDish,
    type MadePackage,
    makePackage,
    unpublish,
    Visitor,
} from './cart-shop.ts';

let shop: StartedShop;
let owner: StaffPerson;
let toast: MadeProduct;
let soup: MadeProduct;
let kapsalon: MadeProduct;
let sauces: MadeGroup;
let lunch: MadePackage;

function withSauce(place: number) {
    return [
        { choiceIds: [sauces.choiceIds[place]], groupId: sauces.groupId },
    ];
}

function namesOf(cart: {
    lines: readonly { name: string; position: number }[];
}): string[] {
    return cart.lines
        .toSorted((one, other) => one.position - other.position)
        .map(({ name }) => name);
}

async function saveContact(cartId: string, email: string): Promise<void> {
    await setDetails(shop.scope).run({
        input: {
            ...guest(),
            cartId,
            details: {
                email,
                firstName: 'Anna',
                phone: '0612345678',
                pickup: nextTime(),
            },
        },
    });
}

beforeAll(async () => {
    shop = await startShop();
    const { scope } = shop;
    owner = await makeStaff(scope);
    toast = await makeDish(scope, 'Toast', 7.95);
    soup = await makeDish(scope, 'Soep', 5.5);
    kapsalon = await makeDish(scope, 'Kapsalon', 10);
    sauces = await makeGroup(scope, [0.5, 0.75]);
    await choicesOf(scope).createDishChoiceGroups({
        group_id: sauces.groupId,
        product_id: kapsalon.productId,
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

afterAll(() => shop?.stop());

describe('a line', () => {
    it('grows when the same dish with the same choices comes', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(kapsalon.productId, 1, withSauce(0));
        const same = await visitor.order(kapsalon.productId, 2, withSauce(0));
        expect(same.lines).toMatchObject([
            { pieceCents: 1050, pieces: 3, totalCents: 3150 },
        ]);
        const other = await visitor.order(kapsalon.productId, 1, withSauce(1));
        expect(other.lines.map(({ pieces }) => pieces)).toEqual([3, 1]);
        expect(other.count).toBe(4);
    });

    it('keeps its place with other choices, and joins an equal one', async () => {
        const visitor = await Visitor.withCart(shop);
        const first = await visitor.order(
            kapsalon.productId,
            1,
            withSauce(0),
        );
        const line = first.lines[0];
        await visitor.order(soup.productId);
        await visitor.order(kapsalon.productId, 2, withSauce(1));
        const cart = await visitor.change(`lines/${line?.id}`, {
            choices: withSauce(1),
        });
        expect(namesOf(cart)).toEqual(['Kapsalon', 'Soep']);
        expect(cart.lines[0]).toMatchObject({
            id: line?.id,
            pieceCents: 1075,
            pieces: 3,
            position: line?.position,
        });
    });

    it('changes once for one key', async () => {
        const visitor = await Visitor.withCart(shop);
        const key = randomUUID();
        const body = { choices: [], dishId: toast.productId, pieces: 1 };
        await visitor.change('dishes', body, key);
        const cart = await visitor.change('dishes', body, key);
        expect(cart.count).toBe(1);
    });

    it('gives another mark after each change', async () => {
        const visitor = await Visitor.withCart(shop);
        const first = await visitor.order(toast.productId);
        const second = await visitor.order(toast.productId);
        expect(second.mark).not.toBe(first.mark);
        expect((await visitor.read()).mark).toBe(second.mark);
    });
});

describe('taking off and putting back', () => {
    it('returns to its place with its choices and coupon', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        const cart = await visitor.order(
            kapsalon.productId,
            2,
            withSauce(0),
        );
        await visitor.order(soup.productId);
        const { code } = await makeCoupon(shop.scope, owner, {
            conditions: { minimumCents: 3000 },
        });
        await visitor.change('coupon', { code });
        const line = cart.lines.find(({ name }) => name === 'Kapsalon');
        const without = await visitor.change(`lines/${line?.id}/remove`);
        expect(namesOf(without)).toEqual(['Toast', 'Soep']);
        expect(without.coupons).toEqual([]);
        expect(without.removed).toEqual([
            { key: line?.id, name: 'Kapsalon', position: line?.position },
        ]);
        const back = await visitor.change(`lines/${line?.id}/restore`);
        expect(namesOf(back)).toEqual(['Toast', 'Kapsalon', 'Soep']);
        expect(back.removed).toEqual([]);
        expect(back.coupons.map((coupon) => coupon.code)).toEqual([code]);
        expect(
            back.lines.find(({ name }) => name === 'Kapsalon'),
        ).toMatchObject({ choices: line?.choices, pieces: 2 });
    });

    it('works for two removals, and empties and fills the cart', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        const { lines } = await visitor.order(soup.productId);
        for (const { id } of lines) {
            await visitor.change(`lines/${id}/remove`);
        }
        const empty = await visitor.read();
        expect(empty).toMatchObject({ count: 0, extras: [], lines: [] });
        expect(empty.removed).toHaveLength(2);
        for (const { key } of empty.removed) {
            await visitor.change(`lines/${key}/restore`);
        }
        expect(namesOf(await visitor.read())).toEqual(['Toast', 'Soep']);
    });

    it('adds up when the dish was ordered again', async () => {
        const visitor = await Visitor.withCart(shop);
        const { lines } = await visitor.order(toast.productId, 2);
        await visitor.change(`lines/${lines[0]?.id}/remove`);
        await visitor.order(toast.productId, 1);
        const cart = await visitor.change(`lines/${lines[0]?.id}/restore`);
        expect(cart.lines).toMatchObject([{ pieces: 3 }]);
    });

    it('is refused when the dish went off', async () => {
        const dish = await makeDish(shop.scope, 'Dagschotel', 9);
        const visitor = await Visitor.withCart(shop);
        const { lines } = await visitor.order(dish.productId);
        await visitor.change(`lines/${lines[0]?.id}/remove`);
        const dishes = dishesOf(shop.scope);
        const [details] = await dishes.listDishDetails({
            product_id: dish.productId,
        });
        await dishes.updateDishDetails({
            available: false,
            id: details?.id ?? '',
        });
        const { cart, problem } = await visitor.refused(
            `lines/${lines[0]?.id}/restore`,
        );
        expect(problem).toMatchObject({
            code: ProblemCode.DishOff,
            values: { dish: { name: 'Dagschotel' } },
        });
        expect(cart?.lines).toEqual([]);
    });
});

describe('a package', () => {
    it('changes, goes and comes back as a whole', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(soup.productId);
        const two = await visitor.orderPackage(lunch, 2);
        expect(two).toMatchObject({
            count: 3,
            packages: [{ pieces: 2, savingCents: 400, totalCents: 2290 }],
        });
        const { key } = two.packages[0] ?? {};
        const one = await visitor.change(`packages/${key}`, { pieces: 1 });
        expect(one.packages).toMatchObject([{ pieces: 1, savingCents: 200 }]);
        const inside = one.packages[0]?.lines[0]?.id;
        expect(await visitor.codeOf(`lines/${inside}`, { pieces: 2 })).toBe(
            ProblemCode.NotAllowed,
        );
        const gone = await visitor.change(
            `packages/${one.packages[0]?.key}/remove`,
        );
        expect(gone).toMatchObject({
            packages: [],
            removed: [{ name: 'Verzonnen pakket' }],
        });
        const back = await visitor.change(
            `lines/${gone.removed[0]?.key}/restore`,
        );
        expect(back.packages).toMatchObject([{ pieces: 1, savingCents: 200 }]);
    });

    it('names the dish that is off', async () => {
        const dish = await makeDish(shop.scope, 'Uitverkocht', 4, {
            details: { available: false },
        });
        const made = await makePackage(
            shop.scope,
            [
                [toast.productId, 1],
                [dish.productId, 1],
            ],
            100,
        );
        const visitor = await Visitor.withCart(shop);
        const { cart, problem } = await visitor.refused('packages', {
            items: made.itemIds.map((itemId) => ({ choices: [], itemId })),
            packageId: made.packageId,
            pieces: 1,
        });
        expect(problem).toMatchObject({
            code: ProblemCode.DishOff,
            values: { dish: { name: 'Uitverkocht' } },
        });
        expect(cart?.count).toBe(0);
    });
});

describe('a package that left the menu', () => {
    it('loses its saving, and the new total is shown first', async () => {
        const made = await makePackage(
            shop.scope,
            [
                [toast.productId, 1],
                [soup.productId, 1],
            ],
            200,
        );
        const visitor = await Visitor.withCart(shop);
        const before = await visitor.orderPackage(made);
        expect(before.amounts.total.netCents).toBe(1145);
        await saveContact(visitor.cartId, newAddress());
        await unpublish(shop.scope, made.packageId);

        const refusal = await place(
            shop.scope,
            await inputFor(shop.scope, visitor.cartId, {
                expectedTotalCents: 1145,
            }),
        ).then(
            () => null,
            (error: unknown) => readProblem(error),
        );
        expect(refusal).toMatchObject({
            code: ProblemCode.TotalChanged,
            values: {
                changes: [
                    {
                        change: TotalChangeKind.Gone,
                        name: 'Pakketkorting',
                        newCents: 0,
                        oldCents: 200,
                        subject: TotalChangeSubject.Discount,
                    },
                ],
                newCents: 1345,
                oldCents: 1145,
            },
        });

        const cart = await visitor.read();
        expect(cart.amounts.total.netCents).toBe(1345);
        expect(cart.packages).toMatchObject([
            {
                problems: [{ code: ProblemCode.PackageGone }],
                savingCents: 0,
                totalCents: 1345,
            },
        ]);
        const { orderId } = await place(
            shop.scope,
            await inputFor(shop.scope, visitor.cartId, {
                expectedTotalCents: 1345,
            }),
        );
        expect(orderId).not.toBe('');
    });
});

describe('a package with another price rule', () => {
    it.each([
        ['dearer', PriceRule.FixedDiscount, 100, 100],
        ['cheaper', PriceRule.FixedDiscount, 300, 300],
        ['of another kind', PriceRule.Percent, 1000, 135],
    ])(
        'that is %s counts at once, and the customer agrees first',
        async (_name, rule, value, savingCents) => {
            const { scope } = shop;
            const made = await makePackage(
                scope,
                [
                    [toast.productId, 1],
                    [soup.productId, 1],
                ],
                200,
            );
            const visitor = await Visitor.withCart(shop);
            await visitor.orderPackage(made);
            await saveContact(visitor.cartId, newAddress());
            await changePriceRule(scope, made, rule, value);

            const newCents = 1345 - savingCents;
            const { amounts, packages } = await visitor.read();
            expect(amounts.total.netCents).toBe(newCents);
            expect(packages).toMatchObject([{ problems: [], savingCents }]);

            const seen = await inputFor(scope, visitor.cartId, {
                expectedTotalCents: 1145,
            });
            const refusal = await place(scope, seen).then(
                () => null,
                (error: unknown) => readProblem(error),
            );
            expect(refusal).toMatchObject({
                code: ProblemCode.TotalChanged,
                values: {
                    changes: [
                        {
                            change: TotalChangeKind.Discount,
                            name: 'Pakketkorting',
                            newCents: savingCents,
                            oldCents: 200,
                        },
                    ],
                    newCents,
                    oldCents: 1145,
                },
            });
            const { orderId } = await place(scope, {
                ...seen,
                expectedTotalCents: newCents,
            });
            expect(orderId).not.toBe('');
        },
    );
});

describe('an allergen the customer avoids', () => {
    it('warns in the cart, stops adding and never stops ordering', async () => {
        const dish = await makeDish(shop.scope, 'Kaassoep', 6);
        const termId = await makeTerm(shop.scope);
        await shop.scope.resolve(ContainerRegistrationKeys.LINK).create({
            [Modules.PRODUCT]: { product_id: dish.productId },
            [DISH_MODULE]: { dish_term_id: termId },
        });
        const customerId = await accountsOf(shop).makeAccount(newAddress());
        const visitor = await Visitor.withCart(shop, customerId);
        await visitor.order(dish.productId);
        await saveContact(visitor.cartId, newAddress());
        await shop.scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { allergens: [termId] });

        const { lines } = await visitor.read();
        expect(lines[0]?.problems).toMatchObject([
            { code: ProblemCode.HasYourAllergen },
        ]);
        expect(
            await visitor.codeOf(`lines/${lines[0]?.id}`, { pieces: 2 }),
        ).toBe(ProblemCode.HasYourAllergen);
        expect(
            await visitor.codeOf('dishes', {
                choices: [],
                dishId: dish.productId,
                pieces: 1,
            }),
        ).toBe(ProblemCode.HasYourAllergen);
        const { orderId } = await place(
            shop.scope,
            await inputFor(shop.scope, visitor.cartId, {
                actor: { customerId, kind: ActorKind.Customer },
            }),
        );
        expect(orderId).not.toBe('');
    });
});

describe('what changed since the last visit', () => {
    it('names a dish and a choice that are gone', async () => {
        const dish = await makeDish(shop.scope, 'Seizoensgerecht', 9);
        const group = await makeGroup(shop.scope, [0.5]);
        const filled = await makeDish(shop.scope, 'Wrap', 8);
        await choicesOf(shop.scope).createDishChoiceGroups({
            group_id: group.groupId,
            product_id: filled.productId,
        });
        const visitor = await Visitor.withCart(shop);
        await visitor.order(dish.productId);
        await visitor.order(filled.productId, 1, [
            { choiceIds: group.choiceIds, groupId: group.groupId },
        ]);
        await unpublish(shop.scope, dish.productId);
        await choicesOf(shop.scope).updateChoices({
            available: false,
            id: group.choiceIds[0] ?? '',
        });
        const cart = await visitor.read();
        expect(cart.lines).toHaveLength(2);
        expect(
            cart.changes.map(({ name, problem, subject }) => [
                subject,
                name,
                problem.code,
            ]),
        ).toEqual([
            ['dish', 'Seizoensgerecht', ProblemCode.DishGone],
            ['choice', 'Keuze 0', ProblemCode.ChoiceOff],
        ]);
    });

    it('shows the day of a preorder and refuses another day', async () => {
        const today = dayOf(new Date());
        const [first, second] = await Promise.all(
            [2, 3].map((days) =>
                makeDish(shop.scope, `Vooraf ${days}`, 20, {
                    details: { preorder_day: addDays(today, days) },
                }),
            ),
        );
        const visitor = await Visitor.withCart(shop);
        const cart = await visitor.order(first?.productId ?? '');
        expect(cart.preorder?.day).toBe(addDays(today, 2));
        const { problem } = await visitor.refused('dishes', {
            choices: [],
            dishId: second?.productId,
            pieces: 1,
        });
        expect(problem.code).toBe(ProblemCode.PreorderOtherDay);
    });
});

describe('whose cart it is', () => {
    it('gives one answer for an unknown cart and that of another', async () => {
        const customerId = await accountsOf(shop).makeAccount(newAddress());
        const account = await Visitor.withCart(shop, customerId);
        const stranger = new Visitor(shop);
        stranger.cartId = account.cartId;
        const ofOther = await stranger.refusedReading();
        stranger.cartId = 'cart_unknown';
        expect(await stranger.refusedReading()).toEqual(ofOther);
        expect(ofOther.problem.code).toBe(ProblemCode.NotFound);
        expect((await account.read()).points?.signedIn).toBe(true);
    });

    it('joins two carts without losing anything', async () => {
        const customerId = await accountsOf(shop).makeAccount(newAddress());
        const account = await Visitor.withCart(shop, customerId);
        await account.order(toast.productId, 2);
        const second = await makeCoupon(shop.scope, owner);
        await account.change('coupon', { code: second.code });
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        await visitor.order(kapsalon.productId, 1, withSauce(0));
        await visitor.orderPackage(lunch);
        const alone = await makeCoupon(shop.scope, owner, {
            conditions: { standsAlone: true },
        });
        await visitor.change('coupon', { code: alone.code });
        await visitor.signIn(customerId);
        const joined = await visitor.join();
        expect(visitor.cartId).toBe(account.cartId);
        expect(namesOf(joined)).toEqual(['Toast', 'Kapsalon']);
        expect(joined.lines.map(({ pieces }) => pieces)).toEqual([3, 1]);
        expect(joined.packages).toHaveLength(1);
        expect(joined.coupons.map(({ code }) => code)).toEqual([alone.code]);
        expect(joined.changes).toMatchObject([
            {
                name: second.code,
                problem: { code: ProblemCode.CouponStandsAlone },
            },
        ]);
    });

    it('becomes the cart of an account without one', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        const before = visitor.cartId;
        await visitor.signIn(
            await accountsOf(shop).makeAccount(newAddress()),
        );
        const joined = await visitor.join();
        expect(visitor.cartId).toBe(before);
        expect(joined).toMatchObject({ count: 1, points: { signedIn: true } });
    });
});

describe('a cart that was ordered', () => {
    it('stays full until it is paid, and refuses a change', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        await saveContact(visitor.cartId, newAddress());
        await place(
            shop.scope,
            await inputFor(shop.scope, visitor.cartId, {
                method: PayMethod.Ideal,
                way: WayToPay.Online,
            }),
        );
        const cart = await visitor.read();
        expect(cart.openOrder?.address).toContain('/afrekenen/order-received/');
        expect(cart.openOrder?.heldUntil).not.toBeNull();
        expect(cart.lines[0]?.problems).toEqual([]);
        const refused = await visitor.refused('dishes', {
            choices: [],
            dishId: toast.productId,
            pieces: 1,
        });
        expect(refused.problem).toEqual({
            code: ProblemCode.CartAlreadyOrdered,
            values: { address: cart.openOrder?.address },
        });
        expect(refused.cart?.openOrder).toEqual(cart.openOrder);
    });

    it('is gone when the order is received', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        await saveContact(visitor.cartId, newAddress());
        await place(shop.scope, await inputFor(shop.scope, visitor.cartId));
        const { problem } = await visitor.refusedReading();
        expect(problem.code).toBe(ProblemCode.CartAlreadyOrdered);
        const refused = await visitor.refused('dishes', {
            choices: [],
            dishId: toast.productId,
            pieces: 1,
        });
        expect(refused.cart).toBeNull();
    });
});

describe('asking for a review', () => {
    it('is not announced to a person who refused it', async () => {
        const email = newAddress();
        const visitor = await Visitor.withCart(shop);
        await visitor.order(toast.productId);
        await saveContact(visitor.cartId, email);
        expect((await visitor.read()).mayAskReview).toBe(true);
        await shop.scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .createMessageRefusals({
                email_key: personKeys({ email }).emailKey ?? null,
                kind: RefusalKind.Review,
                phone_key:
                    personKeys({ phone: '0612345678' }).phoneKey ?? null,
                time: new Date(),
            });
        expect((await visitor.read()).mayAskReview).toBe(false);
        await saveContact(visitor.cartId, newAddress());
        expect((await visitor.read()).mayAskReview).toBe(true);
    });

    it('is one choice for the checkout and the account', async () => {
        const email = newAddress();
        const customerId = await accountsOf(shop).makeAccount(email);
        const visitor = await Visitor.withCart(shop, customerId);
        await visitor.order(toast.productId);
        await saveContact(visitor.cartId, email);
        await visitor.change('details', {
            details: { reviewNoticeShown: true, reviewRefused: true },
        });
        expect((await readMessages(shop.scope, customerId)).reviewRequest).toBe(
            true,
        );
        await place(shop.scope, await inputFor(shop.scope, visitor.cartId));
        const choices = await readMessages(shop.scope, customerId);
        expect(choices.reviewRequest).toBe(false);

        const next = await Visitor.withCart(shop, customerId);
        await next.order(toast.productId);
        expect((await next.read()).mayAskReview).toBe(false);
        await saveMessages(shop.scope).run({
            input: {
                actor: { customerId, kind: ActorKind.Customer },
                choices: { ...choices, reviewRequest: true },
            },
        });
        expect((await next.read()).mayAskReview).toBe(true);
    });
});
