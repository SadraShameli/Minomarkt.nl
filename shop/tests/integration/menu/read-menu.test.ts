import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import { createProductsWorkflow } from '@medusajs/medusa/core-flows';
import {
    DishPage,
    Menu,
    PackagePage,
} from '@minomarkt/shared/shapes/catalogue';
import {
    ChoiceKind,
    DishAvailability,
    PriceRule,
    TermKind,
    VersionSubject,
} from '@minomarkt/shared/values/catalogue';
import { ReviewState } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { REVIEWS_MODULE } from '@minomarkt/medusa/src/modules/reviews/index';
import type { ReviewsService } from '@minomarkt/medusa/src/modules/reviews/service';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { readDish } from '@minomarkt/medusa/src/workflows/menu/read-dish';
import { readMenu } from '@minomarkt/medusa/src/workflows/menu/read-menu';
import { readPackage } from '@minomarkt/medusa/src/workflows/menu/read-package';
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
    const draft = await makeProduct(
        'proef-concept',
        8,
        ProductStatus.DRAFT,
    );
    draftId = draft.id;
    const sauce = await makeProduct(
        'proef-saus',
        0.75,
        ProductStatus.DRAFT,
    );
    pizzaId = pizza.id;
    await dishes.createDishDetails({
        allergens_checked_at: new Date(),
        hidden: true,
        product_id: pizzaId,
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

    const type = await products.createProductTypes({ value: PACKAGE_TYPE });
    const pack = await products.createProducts({
        handle: 'proef-pakket',
        status: ProductStatus.PUBLISHED,
        title: 'Verzonnen pakket',
        type_id: type.id,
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
    await shop.scope
        .resolve<ReviewsService>(REVIEWS_MODULE)
        .createReviews([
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
    const menu = Menu.parse(await readMenu(shop.scope));
    const pizza = menu.dishes.find(({ id }) => id === pizzaId);
    expect(menu.dishes.map(({ address }) => address)).not.toContain(
        'proef-concept',
    );
    expect(pizza).toMatchObject({
        allergensChecked: true,
        availability: DishAvailability.Available,
        hasChoices: true,
        hiddenFromList: true,
        priceCents: 950,
        rating: { average: 4, count: REVIEWS - 1 },
    });
});

it('says when a dish last changed, and nothing of the future', async () => {
    const dishes = shop.scope.resolve<DishService>(DISH_MODULE);
    const { variants } = await shop.scope
        .resolve(Modules.PRODUCT)
        .retrieveProduct(pizzaId, { relations: ['variants'] });
    const variantId = variants[0]?.id ?? '';
    const day = (days: number) =>
        new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const changedAt = async () => {
        const { dishes: found } = await readMenu(shop.scope);
        return found.find(({ id }) => id === pizzaId)?.updatedAt;
    };
    const before = await changedAt();
    await dishes.createPriceChanges({
        offer_cents: null,
        price_cents: 950,
        valid_from: day(-3),
        valid_to: day(3),
        variant_id: variantId,
    });
    expect(await changedAt()).toBe(before);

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
    const page = PackagePage.parse(
        await readPackage(shop.scope, 'proef-pakket'),
    );
    const [dish] = page.dishes;
    const [choice] = dish?.choiceGroups[0]?.choices ?? [];
    expect(dish?.terms.map(({ id }) => id)).toEqual([glutenId]);
    expect(choice).toMatchObject({ priceCents: 75, startAnswer: true });
    expect(choice?.allergens.map(({ id }) => id)).toEqual([milkId]);
    expect(page.package).toMatchObject({
        available: true,
        dishesCents: 1900,
        priceCents: 1710,
        savingCents: 190,
    });
});

it('gives the 20 newest approved reviews of a dish', async () => {
    const page = DishPage.parse(await readDish(shop.scope, 'proef-pizza'));
    expect(page.reviews).toHaveLength(20);
    expect(page.reviews[0]?.text).toBe(`Verzonnen ${REVIEWS - 1}`);
});

it('gives a draft only by its own id', async () => {
    const address = 'proef-concept';
    await expect(readDish(shop.scope, address)).resolves.toBeNull();
    await expect(
        readDish(shop.scope, address, pizzaId),
    ).resolves.toBeNull();
    const page = await readDish(shop.scope, address, draftId);
    expect(page?.dish.address).toBe(address);
});
