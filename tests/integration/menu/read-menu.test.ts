import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { REVIEWS_MODULE } from '@minomarkt/medusa/src/modules/reviews/index';
import type { ReviewsService } from '@minomarkt/medusa/src/modules/reviews/service';
import { readCatalogue } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { readDishReviews } from '@minomarkt/medusa/src/workflows/menu/read-dish-reviews';
import { readItemsNow } from '@minomarkt/medusa/src/workflows/menu/read-items-now';
import { readMenuNow } from '@minomarkt/medusa/src/workflows/menu/read-menu-now';
import {
    DishReviews,
    ItemsNow,
    Menu,
    MenuNow,
} from '@minomarkt/shared/shapes/catalogue';
import {
    AddressKind,
    ChoiceKind,
    DishAvailability,
    PriceRule,
    TermKind,
    VersionSubject,
} from '@minomarkt/shared/values/catalogue';
import { ReviewState } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const REVIEWS = 22;

let shop: StartedShop;
let draftId: string;
let pizzaId: string;
let glutenId: string;
let milkId: string;

async function makeProduct(
    handle: string,
    euros: number,
    status = ProductStatus.PUBLISHED,
) {
    const { result } = await createProductsWorkflow(shop.scope).run({
        input: {
            products: [
                {
                    handle,
                    options: [{ title: 'Soort', values: ['Gewoon'] }],
                    status,
                    title: `Verzonnen ${handle}`,
                    variants: [
                        {
                            manage_inventory: false,
                            options: { Soort: 'Gewoon' },
                            prices: [{ amount: euros, currency_code: 'eur' }],
                            title: 'Gewoon',
                        },
                    ],
                },
            ],
        },
    });
    const [product] = result;
    const variant = product?.variants[0];
    if (!product || !variant) {
        throw new Error('The product was not made.');
    }
    return { id: product.id, variantId: variant.id };
}

beforeAll(async () => {
    shop = await startShop();
    const dishes = shop.scope.resolve<DishService>(DISH_MODULE);
    const choices = shop.scope.resolve<ChoicesService>(CHOICES_MODULE);
    const packages = shop.scope.resolve<PackagesService>(PACKAGES_MODULE);
    const products = shop.scope.resolve(Modules.PRODUCT);

    const pizza = await makeProduct('proef-pizza', 9.5);
    const draft = await makeProduct('proef-concept', 8, ProductStatus.DRAFT);
    draftId = draft.id;
    const sauce = await makeProduct('proef-saus', 0.75, ProductStatus.DRAFT);
    pizzaId = pizza.id;
    await dishes.updateDishDetails({
        data: { hidden: true },
        selector: { product_id: pizzaId },
    });
    const [gluten, milk] = await dishes.createDishTerms([
        { address: 'gluten', kind: TermKind.Allergen, name: 'gluten' },
        { address: 'melk', kind: TermKind.Allergen, name: 'melk' },
    ]);
    const group = await choices.createChoiceGroups({
        kind: ChoiceKind.Single,
        required: true,
        staff_name: 'Saus',
        title: 'Saus',
    });
    const choice = await choices.createChoices({
        group_id: group.id,
        label: 'Knoflooksaus',
        variant_id: sauce.variantId,
    });
    await choices.createDishChoiceGroups({
        group_id: group.id,
        product_id: pizzaId,
    });
    if (!gluten || !milk) {
        throw new Error('The terms were not made.');
    }
    glutenId = gluten.id;
    milkId = milk.id;
    await shop.scope.resolve(ContainerRegistrationKeys.LINK).create([
        {
            [Modules.PRODUCT]: { product_id: pizzaId },
            [DISH_MODULE]: { dish_term_id: glutenId },
        },
        {
            [CHOICES_MODULE]: { choice_id: choice.id },
            [DISH_MODULE]: { dish_term_id: milkId },
        },
    ]);

    const [type] = await products.listProductTypes({ value: PACKAGE_TYPE });
    const pack = await products.createProducts({
        handle: 'proef-pakket',
        status: ProductStatus.PUBLISHED,
        title: 'Verzonnen pakket',
        type_id: type?.id,
    });
    await packages.createPackageDetails({
        price_rule: PriceRule.Percent,
        product_id: pack.id,
        value: 1000,
    });
    await packages.createPackageItems({
        amount: 2,
        package_id: pack.id,
        product_id: pizzaId,
    });
    await shop.scope.resolve<ReviewsService>(REVIEWS_MODULE).createReviews([
        ...Array.from({ length: REVIEWS }, (_, index) => ({
            dish_id: pizzaId,
            received_at: new Date(Date.UTC(2027, 0, index + 1)),
            stars: index === 0 ? null : 4,
            state: ReviewState.Approved,
            text: `Verzonnen ${index}`,
        })),
        {
            dish_id: pizzaId,
            received_at: new Date(),
            stars: 1,
            state: ReviewState.Waiting,
            text: 'Wacht nog.',
        },
    ]);
});

afterAll(async () => {
    await shop.stop();
});

it('gives the menu in the shared shape, without drafts', async () => {
    const menu = Menu.parse(await readCatalogue(shop.scope));
    const pizza = menu.dishes.find(({ id }) => id === pizzaId);
    expect(menu.dishes.map(({ address }) => address)).not.toContain(
        'proef-concept',
    );
    expect(pizza).toMatchObject({
        availability: DishAvailability.Available,
        hasChoices: true,
        hiddenFromList: true,
        priceCents: 950,
        rating: { average: 4, count: REVIEWS - 1 },
    });
});

it('gives the same price and stock of now as the menu', async () => {
    const whole = await readCatalogue(shop.scope);
    const menu = ItemsNow.parse(whole);
    const pizza = menu.dishes.find(({ id }) => id === pizzaId);
    const [pack] = menu.packages;
    if (!pizza || !pack) {
        throw new Error('The dish or the package is not on the menu.');
    }
    expect(
        await readItemsNow(shop.scope, { ids: [pizzaId, pack.id, draftId] }),
    ).toEqual({ dishes: [pizza], packages: [pack] });
    expect(await readItemsNow(shop.scope, { ids: [pack.id] })).toEqual({
        dishes: [],
        packages: [pack],
    });
    const { dishes, packages } = MenuNow.parse(whole);
    const list = await readMenuNow(shop.scope);
    expect(list.dishes).toHaveLength(dishes.length);
    expect(list.dishes).toEqual(expect.arrayContaining(dishes));
    expect(list.packages).toEqual(expect.arrayContaining(packages));
});

it('says when a dish last changed', async () => {
    const dishes = shop.scope.resolve<DishService>(DISH_MODULE);
    const changedAt = async () => {
        const { dishes: found } = await readCatalogue(shop.scope);
        return found.find(({ id }) => id === pizzaId)?.updatedAt;
    };
    const version = new Date(Date.now() + 1000);
    await dishes.createCatalogueVersions({
        content: {},
        number: 1000,
        product_id: pizzaId,
        saved_at: version,
        subject: VersionSubject.Dish,
    });
    expect(await changedAt()).toBe(version.toISOString());
});

it('has the allergens of dish, choice and package', async () => {
    const { dishes, packages } = Menu.parse(await readCatalogue(shop.scope));
    const dish = dishes.find(({ id }) => id === pizzaId);
    const [choice] = dish?.choiceGroups[0]?.choices ?? [];
    expect(dish?.terms.map(({ id }) => id)).toEqual([glutenId]);
    expect(choice).toMatchObject({ priceCents: 75, startAnswer: true });
    expect(choice?.allergens.map(({ id }) => id)).toEqual([milkId]);
    expect(
        packages.find(({ address }) => address === 'proef-pakket'),
    ).toMatchObject({
        available: true,
        dishesCents: 1900,
        priceCents: 1710,
        savingCents: 190,
    });
});

it('gives the 20 newest approved reviews of a dish', async () => {
    const { reviews } = DishReviews.parse(
        await readDishReviews(shop.scope, pizzaId),
    );
    expect(reviews).toHaveLength(20);
    expect(reviews[0]?.text).toBe(`Verzonnen ${REVIEWS - 1}`);
});

it('knows the languages, addresses, photos and tags of a dish', async () => {
    const products = shop.scope.resolve(Modules.PRODUCT);
    await shop.scope.resolve(Modules.TRANSLATION).createTranslations([
        {
            locale_code: 'en',
            reference: 'product',
            reference_id: pizzaId,
            translations: { title: 'Invented pizza' },
        },
        {
            locale_code: 'de',
            reference: 'product',
            reference_id: pizzaId,
            translations: { title: ' ' },
        },
    ]);
    await shop.scope.resolve<DishService>(DISH_MODULE).createLocalAddresses({
        address: 'invented-pizza',
        kind: AddressKind.Dish,
        locale: 'en',
        thing_id: pizzaId,
    });
    const [kept, removed] = await products.createProductTags([
        { value: 'Proef pittig' },
        { value: 'Proef weg' },
    ]);
    await products.updateProducts(pizzaId, {
        images: [{ url: '/twee.jpg' }, { url: '/een.jpg' }],
        tag_ids: [kept?.id ?? '', removed?.id ?? ''],
    });
    await products.softDeleteProductTags([removed?.id ?? '']);

    const { addresses, dishes } = Menu.parse(await readCatalogue(shop.scope));
    const pizza = dishes.find(({ id }) => id === pizzaId);
    expect(pizza).toMatchObject({
        photos: [{ address: '/twee.jpg' }, { address: '/een.jpg' }],
        tags: [{ address: 'proef-pittig', name: 'Proef pittig' }],
        titleLanguages: ['en'],
    });
    expect(addresses?.current[pizzaId]).toEqual({ en: 'invented-pizza' });
});

it('counts the free pieces of a dish, and none without a place', async () => {
    const products = shop.scope.resolve(Modules.PRODUCT);
    const inventory = shop.scope.resolve(Modules.INVENTORY);
    const [store] = await shop.scope.resolve(Modules.STORE).listStores();
    const locationId = store?.default_location_id ?? '';
    const counted = await makeProduct('proef-geteld', 5);
    const placeless = await makeProduct('proef-zonder-plaats', 5);
    for (const { variantId } of [counted, placeless]) {
        await products.updateProductVariants(variantId, {
            manage_inventory: true,
        });
    }
    const item = await inventory.createInventoryItems({ title: 'Geteld' });
    await shop.scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.PRODUCT]: { variant_id: counted.variantId },
        [Modules.INVENTORY]: { inventory_item_id: item.id },
        data: { required_quantity: 1 },
    });
    await inventory.createInventoryLevels({
        inventory_item_id: item.id,
        location_id: locationId,
        stocked_quantity: 7,
    });
    await inventory.createReservationItems({
        inventory_item_id: item.id,
        location_id: locationId,
        quantity: 3,
    });
    const stockOf = async (id: string) =>
        (await readCatalogue(shop.scope)).dishes.find((dish) => dish.id === id)
            ?.stock;
    expect(await stockOf(counted.id)).toBe(4);
    expect(await stockOf(placeless.id)).toBe(0);
    await products.updateProductVariants(counted.variantId, {
        allow_backorder: true,
    });
    expect(await stockOf(counted.id)).toBeNull();
});

it('gives a draft only by its own id', async () => {
    const hasDraft = async (id: string | null) => {
        const { dishes } = await readCatalogue(shop.scope, id);
        return dishes.some(({ address }) => address === 'proef-concept');
    };
    expect(await hasDraft(null)).toBe(false);
    expect(await hasDraft(pizzaId)).toBe(false);
    expect(await hasDraft(draftId)).toBe(true);
});
