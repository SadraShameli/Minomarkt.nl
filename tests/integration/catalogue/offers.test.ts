import {
    Modules,
    PriceListStatus,
    PriceListType,
    ProductStatus,
} from '@medusajs/framework/utils';
import { tellTurnedOffers } from '@minomarkt/medusa/src/jobs/offers';
import { calculateCart } from '@minomarkt/medusa/src/workflows/cart/apply-amounts';
import { readCart } from '@minomarkt/medusa/src/workflows/cart/read-cart';
import { readOffers } from '@minomarkt/medusa/src/workflows/catalogue/offer-overview';
import {
    DishPriceHistory,
    OfferForOwner,
} from '@minomarkt/medusa/src/workflows/catalogue/offer-shapes';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import {
    type SavedDish,
    saveDish,
} from '@minomarkt/medusa/src/workflows/catalogue/save-dish';
import type { DishChange } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { readMedusaPrices } from '@minomarkt/medusa/src/workflows/catalogue/write-price-change';
import { readDishContent } from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { z } from 'zod';

import { newCart } from '../money/ordering.ts';
import { prepareSale } from '../money/placed-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    dishesOf,
    makeCategory,
    makeOwner,
    makeProduct,
    packageTypeId,
    signIn,
} from './catalogue.ts';

const LISTS = '/admin/price-lists';
const OFFERS = '/admin/shop/offers';
const HISTORY = '/admin/shop/price-history';
const Listed = z.object({
    price_list: z.object({ id: z.string(), title: z.string() }),
});
const Refused = z.object({ message: z.string() });
const Offers = z.object({ offers: z.array(OfferForOwner) });
const Histories = z.object({ dishes: z.array(DishPriceHistory) });
const HOUR = 60 * 60 * 1000;

const Variants = z.array(z.object({ id: z.string() }));

let shop: StartedShop;
let asOwner: Awaited<ReturnType<typeof signIn>>;
let categoryId: string;

interface Dish {
    readonly id: string;
    readonly name: string;
    readonly variantId: string;
}

async function makeDish(name: string): Promise<Dish> {
    const { result } = await saveDish(shop.scope).run({
        input: {
            ...actOf(await makeOwner(shop.scope)),
            change: {
                category_ids: [categoryId],
                price_cents: 1000,
                title: name,
                vat_class: VatClass.Low,
            },
            productId: null,
            version: null,
        },
    });
    const { data } = await shop.scope.resolve('query').graph({
        entity: 'variant',
        fields: ['id'],
        filters: { product_id: result.productId },
    });
    const [variant] = Variants.parse(data);
    return { id: result.productId, name, variantId: variant?.id ?? '' };
}

function priceFor({ variantId }: Pick<Dish, 'variantId'>, amount = 8) {
    return { amount, currency_code: 'eur', variant_id: variantId };
}

function bodyOfForm(prices: readonly object[], changes: object = {}) {
    return {
        description: 'Verzonnen actie',
        ends_at: null,
        prices,
        starts_at: null,
        status: 'active',
        title: 'Winteractie',
        type: 'sale',
        ...changes,
    };
}

async function makeList(
    dishes: readonly Dish[],
    changes: object = {},
): Promise<string> {
    const made = await asOwner(
        'POST',
        LISTS,
        bodyOfForm(
            dishes.map((dish) => priceFor(dish)),
            changes,
        ),
    );
    expect(made.status).toBe(200);
    return Listed.parse(made.answer).price_list.id;
}

async function offerOf(dish: Dish): Promise<OfferForOwner | undefined> {
    return (await readOffers(shop.scope, { dish: dish.id }))[0];
}

async function historyOf({ variantId }: Dish) {
    const rows = await dishesOf(shop.scope).listPriceChanges(
        { variant_id: variantId },
        { order: { created_at: 'ASC' } },
    );
    return rows.map(({ offer_cents }) => offer_cents);
}

async function saveAs(
    { id }: Dish,
    change: DishChange,
    ask = asOwner,
): Promise<{ answer: unknown; status: number }> {
    return ask('POST', `/admin/shop/dishes/${id}`, {
        change,
        version: await readLastVersionId(shop.scope, id),
    });
}

beforeAll(async () => {
    shop = await startShop();
    categoryId = await makeCategory(shop.scope);
});

beforeEach(async () => {
    asOwner = await signIn(shop, Role.Owner);
});

afterAll(async () => {
    await shop.stop();
});

describe('the form of an offer', () => {
    it('refuses an offer that another owner changed meanwhile', async () => {
        const dish = await makeDish('Samen');
        await makeList([dish]);
        const opened = await offerOf(dish);
        const change = (price_cents: number) =>
            asOwner('POST', `${OFFERS}/${opened?.id}`, {
                ends_at: null,
                price_cents,
                seen: opened?.savedState,
                starts_at: null,
            });
        expect((await change(700)).status).toBe(200);
        expect(await change(600)).toMatchObject({
            answer: { code: ProblemCode.ChangedMeanwhile },
        });
        expect((await offerOf(dish))?.offerCents).toBe(700);
    });
});

describe("Medusa's own form for a price list", () => {
    it('makes an offer for every dish, with its price history', async () => {
        const dishes = [
            await makeDish('Een'),
            await makeDish('Twee'),
            await makeDish('Drie'),
        ];
        await makeList(dishes);
        for (const dish of dishes) {
            expect(await offerOf(dish)).toMatchObject({
                offerCents: 800,
                priceCents: 1000,
                state: 'running',
                wasCents: null,
                whyNoWasPrice: 'too_new',
            });
            expect(await historyOf(dish)).toContain(800);
        }
    });

    it('makes none of them when one is wrong', async () => {
        const good = await makeDish('Goed');
        const wrong = await makeDish('Te duur');
        const { answer, status } = await asOwner(
            'POST',
            LISTS,
            bodyOfForm([priceFor(good), priceFor(wrong, 10)]),
        );
        expect(status).toBe(400);
        expect(Refused.parse(answer).message).toBe(
            'De aanbieding voor Te duur moet lager zijn dan de gewone prijs.',
        );
        expect(await offerOf(good)).toBeUndefined();
        expect(await historyOf(good)).toEqual([null]);
    });

    it('refuses a second offer in the same days, by name', async () => {
        const dish = await makeDish('Dubbel');
        await makeList([dish], { title: 'Eerste actie' });
        const { answer, status } = await asOwner(
            'POST',
            LISTS,
            bodyOfForm([priceFor(dish, 7)]),
        );
        expect(status).toBe(400);
        expect(Refused.parse(answer).message).toBe(
            'Dubbel heeft in deze dagen al de aanbieding “Eerste actie”.',
        );
    });

    it.each<[string, (dish: Dish) => object]>([
        [
            'a customer group',
            (dish) =>
                bodyOfForm([priceFor(dish)], {
                    rules: { 'customer.groups.id': ['cusgroup_1'] },
                }),
        ],
        [
            'an amount of pieces',
            (dish) => bodyOfForm([{ ...priceFor(dish), min_quantity: 5 }]),
        ],
        [
            'a region',
            (dish) =>
                bodyOfForm([
                    { ...priceFor(dish), rules: { region_id: 'reg_1' } },
                ]),
        ],
        [
            'an override',
            (dish) => bodyOfForm([priceFor(dish)], { type: 'override' }),
        ],
        [
            'an end before its start',
            (dish) =>
                bodyOfForm([priceFor(dish)], {
                    ends_at: '2099-01-01T00:00:00.000Z',
                    starts_at: '2099-01-02T00:00:00.000Z',
                }),
        ],
    ])('refuses %s, with a sentence', async (_name, bodyFor) => {
        const dish = await makeDish('Geweigerd');
        const { answer, status } = await asOwner('POST', LISTS, bodyFor(dish));
        expect(status).toBe(400);
        expect(Refused.parse(answer).message).toMatch(/^[A-Z].+\.$/);
        expect(await offerOf(dish)).toBeUndefined();
    });

    it('refuses a package', async () => {
        const { variantId } = await makeProduct(shop.scope, 30, {
            type_id: await packageTypeId(shop.scope),
        });
        const { answer, status } = await asOwner(
            'POST',
            LISTS,
            bodyOfForm([priceFor({ variantId })]),
        );
        expect(status).toBe(400);
        expect(Refused.parse(answer).message).toContain(
            'niet voor pakketten of keuzes',
        );
    });

    it('writes no history for a draft until it is active', async () => {
        const dish = await makeDish('Concept');
        const listId = await makeList([dish], { status: 'draft' });
        expect(await historyOf(dish)).toEqual([null]);
        const { status } = await asOwner('POST', `${LISTS}/${listId}`, {
            description: 'Verzonnen actie',
            status: 'active',
            title: 'Winteractie',
            type: 'sale',
        });
        expect(status).toBe(200);
        expect(await historyOf(dish)).toContain(800);
    });

    it('changes days, adds, changes and removes dishes, and ends', async () => {
        const [one, two] = [await makeDish('Eerst'), await makeDish('Later')];
        const listId = await makeList([one]);
        const path = `${LISTS}/${listId}`;
        const days = await asOwner('POST', path, {
            ends_at: '2099-01-09T10:00:00.000Z',
            rules: {},
            starts_at: null,
        });
        expect(days.status).toBe(200);
        expect(await offerOf(one)).toMatchObject({
            endsAt: '2099-01-09T10:00:00.000Z',
        });

        const added = await asOwner('POST', `${path}/prices/batch`, {
            create: [priceFor(two)],
        });
        expect(added).toMatchObject({
            answer: {
                created: [expect.objectContaining({ amount: 8 }) as unknown],
            },
            status: 200,
        });
        const { id: priceId = '' } = (await offerOf(one)) ?? {};
        const changed = await asOwner('POST', `${path}/prices/batch`, {
            create: [],
            delete: [],
            update: [{ amount: 6.5, id: priceId, variant_id: one.variantId }],
        });
        expect(changed.status).toBe(200);
        expect((await offerOf(one))?.offerCents).toBe(650);

        const removed = await asOwner('POST', `${path}/products`, {
            remove: [one.id],
        });
        expect(Listed.parse(removed.answer).price_list.id).toBe(listId);
        expect(await offerOf(one)).toBeUndefined();
        expect((await historyOf(one)).at(-1)).toBeNull();

        expect(await asOwner('DELETE', path)).toMatchObject({
            answer: { deleted: true, id: listId, object: 'price_list' },
            status: 200,
        });
        expect(await offerOf(two)).toBeUndefined();
        expect((await historyOf(two)).at(-1)).toBeNull();
    });
});

describe('the price that counts', () => {
    const PriceSets = z.array(z.object({ price_set_id: z.string() }));

    async function priceSetOf({ variantId }: Dish): Promise<string> {
        const { data } = await shop.scope.resolve('query').graph({
            entity: 'product_variant_price_set',
            fields: ['price_set_id'],
            filters: { variant_id: variantId },
        });
        return PriceSets.parse(data)[0]?.price_set_id ?? '';
    }

    const read = async (dish: Dish) =>
        (await readMedusaPrices(shop.scope, [dish.variantId], new Date())).get(
            dish.variantId,
        );

    it.each([
        ['from five pieces', { min_quantity: 5 }],
        ['up to five pieces', { max_quantity: 5 }],
        ['for one region', { rules: { region_id: 'reg_1' } }],
        ['in dollars', { currency_code: 'usd' }],
    ])('is never one %s', async (_name, limits) => {
        const dish = await makeDish('Voor iedereen');
        const pricing = shop.scope.resolve(Modules.PRICING);
        const priceSetId = await priceSetOf(dish);
        const price = { amount: 5, currency_code: 'eur', ...limits };
        await pricing.addPrices([{ priceSetId, prices: [price] }]);
        await pricing.createPriceLists([
            {
                description: 'Verzonnen actie',
                prices: [{ ...price, price_set_id: priceSetId }],
                status: PriceListStatus.ACTIVE,
                title: 'Niet voor iedereen',
                type: PriceListType.SALE,
            },
        ]);
        expect(await read(dish)).toEqual({
            offers: [],
            priceCents: 1000,
            productId: dish.id,
        });
    });

    it('has the days of an offer, and nothing of a removed one', async () => {
        const dish = await makeDish('Met dagen');
        const listId = await makeList([dish], {
            ends_at: '2099-01-09T10:00:00.000Z',
        });
        expect((await read(dish))?.offers).toEqual([
            {
                from: null,
                offerCents: 800,
                to: new Date('2099-01-09T10:00:00.000Z'),
            },
        ]);
        await asOwner('DELETE', `${LISTS}/${listId}`);
        expect((await read(dish))?.offers).toEqual([]);
    });
});

describe('the page of one price list', () => {
    it('reads the offers and earlier prices of its own dishes', async () => {
        const one = await makeDish('Bladzij B');
        const two = await makeDish('Bladzij A');
        const other = await makeDish('Andere lijst');
        const listId = await makeList([one, two]);
        await makeList([other]);

        const { answer } = await asOwner('GET', `${OFFERS}?list=${listId}`);
        expect(
            Offers.parse(answer)
                .offers.map(({ dish }) => dish.name)
                .toSorted(),
        ).toEqual(['Bladzij A', 'Bladzij B']);

        const history = await asOwner('GET', `${HISTORY}?list=${listId}`);
        const { dishes } = Histories.parse(history.answer);
        expect(dishes.map(({ dish }) => dish.name)).toEqual([
            'Bladzij A',
            'Bladzij B',
        ]);
        for (const { prices } of dishes) {
            expect(prices[0]).toMatchObject({
                offerCents: 800,
                priceCents: 1000,
                to: null,
            });
            expect(prices.at(-1)).toMatchObject({
                offerCents: null,
                priceCents: 1000,
            });
        }
    });

    it('is empty for a list that does not exist', async () => {
        const [offers, history] = await Promise.all([
            asOwner('GET', `${OFFERS}?list=plist_gone`),
            asOwner('GET', `${HISTORY}?list=plist_gone`),
        ]);
        expect(offers.answer).toEqual({ offers: [] });
        expect(history.answer).toEqual({ dishes: [] });
    });
});

describe('the offer of one dish', () => {
    it('is made, changed and ended from the dish', async () => {
        const dish = await makeDish('Los');
        const days = { ends_at: null, starts_at: null };
        const made = await asOwner('POST', OFFERS, {
            ...days,
            dish_id: dish.id,
            price_cents: 750,
        });
        expect(made).toMatchObject({
            answer: { listName: 'Aanbieding Los', offerCents: 750 },
            status: 200,
        });
        const { id, savedState } = made.answer as OfferForOwner;
        expect(
            await asOwner('POST', `${OFFERS}/${id}`, {
                ...days,
                price_cents: 700,
                seen: savedState,
            }),
        ).toMatchObject({ answer: { id, offerCents: 700 } });
        expect((await asOwner('DELETE', `${OFFERS}/${id}`)).status).toBe(200);
        expect(await offerOf(dish)).toBeUndefined();
    });

    it('keeps the days of a list with more dishes', async () => {
        const [one, two] = [await makeDish('Samen'), await makeDish('Ook')];
        await makeList([one, two]);
        const { id, savedState } = (await offerOf(one)) ?? {};
        const { answer } = await asOwner('POST', `${OFFERS}/${id}`, {
            ends_at: '2099-01-09T10:00:00.000Z',
            price_cents: 700,
            seen: savedState,
            starts_at: null,
        });
        expect(ShopProblem.parse(answer)).toEqual({
            code: ProblemCode.StillUsed,
            values: { by: [{ id: two.id, name: 'Ook' }] },
        });
        await asOwner('DELETE', `${OFFERS}/${id}`);
        expect(await offerOf(one)).toBeUndefined();
        expect((await offerOf(two))?.offerCents).toBe(800);
    });
});

describe('a normal price at or below the offer', () => {
    it('asks first, and then ends the offer', async () => {
        const dish = await makeDish('Goedkoper');
        await makeList([dish]);
        const asOther = await signIn(shop, Role.Owner);
        const asked = await saveAs(dish, { price_cents: 800 }, asOther);
        const problem = ShopProblem.parse(asked.answer);
        if (problem.code !== ProblemCode.NeedsConfirmation) {
            throw new Error(`Another answer: ${problem.code}`);
        }
        expect(problem.values.lines.join(' ')).toContain('Winteractie');
        expect((await offerOf(dish))?.offerCents).toBe(800);

        const confirm = () =>
            asOther('POST', `/admin/shop/dishes/${dish.id}`, {
                confirmation: problem.values.code,
            });
        expect((await confirm()).status).toBe(200);
        expect((await confirm()).status).toBe(409);
        expect(await offerOf(dish)).toBeUndefined();
        expect((await readDishContent(shop.scope, dish.id)).price_cents).toBe(
            800,
        );
    });

    it('asks nothing for a price above it', async () => {
        const dish = await makeDish('Duurder');
        await makeList([dish]);
        expect(await saveAs(dish, { price_cents: 900 })).toMatchObject({
            answer: { productId: dish.id } satisfies Partial<SavedDish>,
            status: 200,
        });
        expect((await offerOf(dish))?.offerCents).toBe(800);
    });

    it('keeps the price and the offer when the save fails', async () => {
        const dish = await makeDish('Mislukt');
        await makeList([dish]);
        const dishes = dishesOf(shop.scope);
        const fails = vi
            .spyOn(dishes, 'createCatalogueVersions')
            .mockRejectedValueOnce(new Error('No version today'));
        await expect(
            saveDish(shop.scope).run({
                input: {
                    ...actOf(await makeOwner(shop.scope)),
                    change: { price_cents: 700 },
                    productId: dish.id,
                    version: await readLastVersionId(shop.scope, dish.id),
                },
            }),
        ).rejects.toThrow();
        fails.mockRestore();
        expect((await offerOf(dish))?.offerCents).toBe(800);
        expect((await readDishContent(shop.scope, dish.id)).price_cents).toBe(
            1000,
        );
    });
});

describe('an offer that starts and ends', () => {
    it('counts in an open cart without anyone doing something', async () => {
        const dishId = await prepareSale(shop.scope);
        const cartId = await newCart(shop.scope, dishId);
        const totalNow = async () => {
            const cart = await readCart(shop.scope, cartId);
            return (await calculateCart(shop.scope, cart)).amounts.total
                .netCents;
        };
        const before = await totalNow();
        const made = await asOwner('POST', OFFERS, {
            dish_id: dishId,
            ends_at: new Date(Date.now() + 6000).toISOString(),
            price_cents: 100,
            starts_at: new Date(Date.now() + 3000).toISOString(),
        });
        expect(made).toMatchObject({ answer: { state: 'planned' } });
        expect(await totalNow()).toBe(before);
        await vi.waitFor(
            async () => expect(await totalNow()).toBeLessThan(before),
            { interval: 200, timeout: 8000 },
        );
        await vi.waitFor(async () => expect(await totalNow()).toBe(before), {
            interval: 200,
            timeout: 8000,
        });
    });

    it('is told to the rest of the shop', async () => {
        const dish = await makeDish('Verteld');
        const start = new Date(Date.now() + HOUR);
        await makeList([dish], { starts_at: start.toISOString() });
        const told = await tellTurnedOffers(
            shop.scope,
            new Date(start.getTime() + 1000),
        );
        expect(told).toMatchObject({ dishes: expect.any(Number) as unknown });
        expect(Number(told.dishes)).toBeGreaterThanOrEqual(1);
    });
});

describe('the addresses of offers', () => {
    it('are closed for staff', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const { variantId } = await makeProduct(shop.scope, 9, {
            status: ProductStatus.PUBLISHED,
        });
        expect((await asStaff('GET', OFFERS)).status).toBe(403);
        expect((await asStaff('GET', `${HISTORY}?list=plist_1`)).status).toBe(
            403,
        );
        expect(
            (
                await asStaff(
                    'POST',
                    LISTS,
                    bodyOfForm([priceFor({ variantId })]),
                )
            ).status,
        ).toBe(403);
    });
});
