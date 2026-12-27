import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    updateProductsWorkflow,
    updateProductVariantsWorkflow,
} from '@medusajs/medusa/core-flows';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import {
    KEPT_VERSIONS,
    readLastVersionId,
    readVersions,
} from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { restoreVersion } from '@minomarkt/medusa/src/workflows/catalogue/restore-version';
import {
    keepVersions,
    readDishContent,
    readPackageContent,
} from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { removeOldVersions } from '@minomarkt/medusa/src/workflows/running/clean-up/technical';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule, VersionSubject } from '@minomarkt/shared/values/catalogue';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { LOCALHOST } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    choicesOf,
    dishesOf,
    makeCategory,
    makeGroup,
    makeOwner,
    makeProduct,
    makeTerm,
    problemOf,
} from './catalogue.ts';

const GONE_PHOTO = '99';

let shop: StartedShop;
let site: Server;
let owner: StaffPerson;

async function keep(productId: string): Promise<string> {
    await keepVersions(shop.scope, [productId], owner.id);
    const id = await readLastVersionId(shop.scope, productId);
    if (id === null) {
        throw new Error('The version was not made.');
    }
    return id;
}

async function changeProduct(
    productId: string,
    title: string,
    photo: string,
): Promise<void> {
    await updateProductsWorkflow(shop.scope).run({
        input: {
            selector: { id: productId },
            update: {
                images: [
                    {
                        metadata: {
                            alternativeText: `Tekst bij ${photo}`,
                            photo_id: photo,
                        },
                        url: `/${photo}.jpg`,
                    },
                ],
                title,
            },
        },
    });
}

async function changePrice(variantId: string, euros: number): Promise<void> {
    await updateProductVariantsWorkflow(shop.scope).run({
        input: {
            product_variants: [
                {
                    id: variantId,
                    prices: [{ amount: euros, currency_code: 'eur' }],
                },
            ],
        },
    });
}

function linkTo(productId: string, termId: string) {
    return {
        [Modules.PRODUCT]: { product_id: productId },
        [DISH_MODULE]: { dish_term_id: termId },
    };
}

async function restore(
    productId: string,
    earlierVersion: string,
    subject: VersionSubject,
) {
    const { result } = await restoreVersion(shop.scope).run({
        input: {
            ...actOf(owner),
            earlierVersion,
            productId,
            subject,
            version: await readLastVersionId(shop.scope, productId),
        },
    });
    return result;
}

async function startSite(): Promise<string> {
    site = createServer(({ url = '' }, response) => {
        const id = new URL(url, 'http://site.example.test').searchParams.get(
            'photo',
        );
        const photos =
            id === GONE_PHOTO
                ? []
                : [
                      {
                          address: `/nieuw-${id}.jpg`,
                          alternativeText: `Tekst bij ${id}`,
                          id,
                          name: `Foto ${id}`,
                      },
                  ];
        response
            .setHeader('content-type', 'application/json')
            .end(JSON.stringify({ folders: [], pages: 1, photos }));
    }).listen(0, LOCALHOST);
    await once(site, 'listening');
    const { port } = site.address() as AddressInfo;
    return `http://${LOCALHOST}:${port}`;
}

beforeAll(async () => {
    shop = await startShop({ settings: { SITE_URL: await startSite() } });
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    try {
        await shop.stop();
    } finally {
        site.close();
    }
});

describe('restoring a dish', () => {
    it('puts all back, but not what is off or the own stock', async () => {
        const { scope } = shop;
        const link = scope.resolve(ContainerRegistrationKeys.LINK);
        const { productId, variantId } = await makeProduct(scope, 9.5);
        const [first, second] = [await makeTerm(scope), await makeTerm(scope)];
        const sauces = await makeGroup(scope, [0.5, 0.75]);
        const drinks = await makeGroup(scope, [2]);
        const [sauce = '', otherSauce = ''] = sauces.choiceIds;
        const [details] = await dishesOf(scope).createDishDetails([
            { product_id: productId, usage_text: 'Warm serveren' },
        ]);
        await changeProduct(productId, 'Eerste naam', '1');
        await link.create(linkTo(productId, first));
        await choicesOf(scope).createDishChoiceGroups({
            group_id: sauces.groupId,
            product_id: productId,
        });
        const own = await choicesOf(scope).createDishChoices({
            choice_id: sauce,
            label: 'Eigen naam',
            price_cents: 60,
            product_id: productId,
        });
        const earlier = await keep(productId);
        const before = await readDishContent(scope, productId);

        await changeProduct(productId, 'Tweede naam', '2');
        await changePrice(variantId, 11);
        await link.dismiss(linkTo(productId, first));
        await link.create(linkTo(productId, second));
        await choicesOf(scope).createDishChoiceGroups({
            group_id: drinks.groupId,
            product_id: productId,
        });
        await choicesOf(scope).updateDishChoices({
            available: false,
            id: own.id,
            label: null,
            price_cents: 90,
        });
        await choicesOf(scope).createDishChoices({
            available: false,
            choice_id: otherSauce,
            label: 'Later gemaakt',
            product_id: productId,
        });
        await dishesOf(scope).updateDishDetails({
            available: false,
            id: details?.id,
            usage_text: 'Koud serveren',
        });
        await keep(productId);

        const { fields, gone } = await restore(
            productId,
            earlier,
            VersionSubject.Dish,
        );

        expect(gone).toEqual([]);
        expect(fields).toEqual(
            expect.arrayContaining([
                'title',
                'photos',
                'price_cents',
                'term_ids',
                'choice_groups',
                'details.usage_text',
            ]),
        );
        const after = await readDishContent(scope, productId);
        expect(after).toMatchObject({
            choice_groups: before.choice_groups,
            details: before.details,
            photos: [
                {
                    address: '/nieuw-1.jpg',
                    alternativeText: 'Tekst bij 1',
                    photo_id: '1',
                },
            ],
            price_cents: 950,
            term_ids: [first],
            title: 'Eerste naam',
        });
        const rows = await choicesOf(scope).listDishChoices({
            product_id: productId,
        });
        expect(rows).toHaveLength(2);
        expect(rows).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    available: false,
                    choice_id: sauce,
                    label: 'Eigen naam',
                    price_cents: 60,
                }),
                expect.objectContaining({
                    available: false,
                    choice_id: otherSauce,
                    label: null,
                }),
            ]),
        );
        const [kept] = await dishesOf(scope).listDishDetails({
            product_id: productId,
        });
        expect(kept?.available).toBe(false);

        const prices = await dishesOf(scope).listPriceChanges(
            { variant_id: variantId },
            { order: { created_at: 'ASC' } },
        );
        expect(prices.map(({ price_cents }) => price_cents)).toEqual([
            950, 1100, 950,
        ]);
        const [newest] = await readVersions(scope, productId);
        expect(newest?.person?.id).toBe(owner.id);
    });

    it('leaves out and names what is gone', async () => {
        const { scope } = shop;
        const { productId } = await makeProduct(scope, 8);
        const termId = await makeTerm(scope);
        const categoryId = await makeCategory(scope);
        const group = await makeGroup(scope, [1]);
        await scope
            .resolve(ContainerRegistrationKeys.LINK)
            .create(linkTo(productId, termId));
        await choicesOf(scope).createDishChoiceGroups({
            group_id: group.groupId,
            product_id: productId,
        });
        await updateProductsWorkflow(scope).run({
            input: {
                selector: { id: productId },
                update: { category_ids: [categoryId] },
            },
        });
        const earlier = await keep(productId);
        await dishesOf(scope).softDeleteDishTerms([termId]);
        await choicesOf(scope).softDeleteChoiceGroups([group.groupId]);
        await updateProductsWorkflow(scope).run({
            input: {
                selector: { id: productId },
                update: { category_ids: [], title: 'Nieuwe naam' },
            },
        });
        await scope
            .resolve(Modules.PRODUCT)
            .deleteProductCategories([categoryId]);

        const { gone } = await restore(productId, earlier, VersionSubject.Dish);

        expect(gone.map(({ id }) => id).toSorted()).toEqual(
            [categoryId, group.groupId, termId].toSorted(),
        );
        expect(gone).toContainEqual({
            id: termId,
            kind: 'term',
            name: 'Verzonnen kenmerk',
        });
        expect(await readDishContent(scope, productId)).toMatchObject({
            category_ids: [],
            choice_groups: [],
            term_ids: [],
            title: 'Verzonnen gerecht',
        });
    });

    it('forgets a planned moment that has passed', async () => {
        const { productId } = await makeProduct(shop.scope, 6);
        const details = await dishesOf(shop.scope).createDishDetails({
            product_id: productId,
            publish_at: new Date('2026-01-09T10:00:00Z'),
        });
        const earlier = await keep(productId);
        await dishesOf(shop.scope).updateDishDetails({
            id: details.id,
            publish_at: null,
            usage_text: 'Later',
        });
        await keep(productId);
        await restore(productId, earlier, VersionSubject.Dish);
        const after = await readDishContent(shop.scope, productId);
        expect(after.details).toMatchObject({
            publish_at: null,
            usage_text: null,
        });
    });

    it('asks a new check when an allergen is left out', async () => {
        const { scope } = shop;
        const { productId } = await makeProduct(scope, 6);
        const termId = await makeTerm(scope);
        await scope
            .resolve(ContainerRegistrationKeys.LINK)
            .create(linkTo(productId, termId));
        await dishesOf(scope).createDishDetails({
            allergens_checked_at: new Date(),
            allergens_checked_by: owner.id,
            product_id: productId,
        });
        const earlier = await keep(productId);
        await changeProduct(productId, 'Andere naam', '8');
        await dishesOf(scope).softDeleteDishTerms([termId]);
        await restore(productId, earlier, VersionSubject.Dish);
        const { details } = await readDishContent(scope, productId);
        expect(details?.allergens_checked_at).toBeNull();
        expect(details?.allergens_checked_by).toBeNull();
    });

    it('names a photo that is gone, and keeps the others', async () => {
        const { productId } = await makeProduct(shop.scope, 6);
        await changeProduct(productId, 'Met foto', GONE_PHOTO);
        const earlier = await keep(productId);
        await changeProduct(productId, 'Andere foto', '7');
        const { gone } = await restore(productId, earlier, VersionSubject.Dish);
        expect(gone).toEqual([
            {
                id: GONE_PHOTO,
                kind: 'photo',
                name: `Tekst bij ${GONE_PHOTO}`,
            },
        ]);
        const { photos } = await readDishContent(shop.scope, productId);
        expect(photos).toEqual([]);
    });

    it('refuses when somebody else saved in between', async () => {
        const { scope } = shop;
        const { productId } = await makeProduct(scope, 7);
        const earlier = await keep(productId);
        await changeProduct(productId, 'Van een ander', '3');
        const problem = await problemOf(
            restoreVersion(scope).run({
                input: {
                    ...actOf(owner),
                    earlierVersion: earlier,
                    productId,
                    subject: VersionSubject.Dish,
                    version: earlier,
                },
            }),
        );
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });
});

describe('restoring a package', () => {
    it('puts the rule, the dishes and the photos back', async () => {
        const { scope } = shop;
        const products = scope.resolve(Modules.PRODUCT);
        const packages = scope.resolve<PackagesService>(PACKAGES_MODULE);
        const type = await products.createProductTypes({
            value: PACKAGE_TYPE,
        });
        const { productId } = await makeProduct(scope, 1, {
            type_id: type.id,
        });
        const [pizza, drink] = [
            await makeProduct(scope, 9),
            await makeProduct(scope, 2),
        ];
        const details = await packages.createPackageDetails({
            price_rule: PriceRule.Percent,
            product_id: productId,
            value: 1000,
        });
        const [pizzas, drinks] = await packages.createPackageItems([
            { amount: 2, package_id: productId, product_id: pizza.productId },
            {
                amount: 1,
                package_id: productId,
                position: 1,
                product_id: drink.productId,
            },
        ]);
        await changeProduct(productId, 'Eerste pakket', '4');
        const earlier = await keep(productId);
        const before = await readPackageContent(scope, productId);

        await packages.updatePackageDetails({
            id: details.id,
            price_rule: PriceRule.FixedPrice,
            value: 1500,
        });
        await packages.updatePackageItems({ amount: 5, id: pizzas?.id });
        await packages.deletePackageItems([drinks?.id ?? '']);
        await changeProduct(productId, 'Tweede pakket', '5');
        await keep(productId);

        await restore(productId, earlier, VersionSubject.Package);
        expect(await readPackageContent(scope, productId)).toEqual({
            ...before,
            photos: [
                {
                    address: '/nieuw-4.jpg',
                    alternativeText: 'Tekst bij 4',
                    photo_id: '4',
                },
            ],
        });
    });
});

it('shows the last versions, and the clean-up removes the others', async () => {
    const { scope } = shop;
    const { productId } = await makeProduct(scope, 8);
    const [first] = await dishesOf(scope).listCatalogueVersions({
        product_id: productId,
    });
    await dishesOf(scope).createCatalogueVersions(
        Array.from({ length: KEPT_VERSIONS + 1 }, (_, index) => ({
            content: first?.content ?? {},
            number: index + 2,
            product_id: productId,
            saved_at: new Date(),
            subject: VersionSubject.Dish,
        })),
    );
    expect(await readVersions(scope, productId)).toHaveLength(KEPT_VERSIONS);
    expect(await removeOldVersions(scope)).toBe(2);
    const left = await dishesOf(scope).listCatalogueVersions(
        { product_id: productId },
        { order: { number: 'ASC' } },
    );
    expect(left).toHaveLength(KEPT_VERSIONS);
    expect(left[0]?.number).toBe(3);
});
