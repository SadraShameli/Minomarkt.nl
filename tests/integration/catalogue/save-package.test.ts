import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { PACKAGE_TYPE } from '@minomarkt/medusa/src/lib/hidden-products';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { calculatePackage } from '@minomarkt/medusa/src/workflows/catalogue/read/read-packages';
import {
    type SavedPackage,
    savePackage,
} from '@minomarkt/medusa/src/workflows/catalogue/save-package';
import type { PackageChange } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { readPackageContent } from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { readCatalogue } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { like } from '@minomarkt/tests/like';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    dishesOf,
    makeOwner,
    makeProduct,
    problemOf,
    signIn,
} from './catalogue.ts';

const PUBLISHED = { status: ProductStatus.PUBLISHED } as const;

let shop: StartedShop;
let owner: StaffPerson;
let asOwner: Awaited<ReturnType<typeof signIn>>;
let pizza: string;
let drink: string;

async function save(
    productId: string | null,
    change: PackageChange,
    version?: string | null,
): Promise<SavedPackage> {
    const seen =
        version === undefined && productId !== null
            ? await readLastVersionId(shop.scope, productId)
            : (version ?? null);
    const { result } = await savePackage(shop.scope).run({
        input: { ...actOf(owner), change, productId, version: seen },
    });
    return result;
}

async function makePackage(change: PackageChange = {}): Promise<string> {
    const { productId } = await save(null, {
        items: [
            { amount: 2, product_id: pizza },
            { amount: 1, product_id: drink },
        ],
        title: 'Verzonnen pakket',
        ...change,
    });
    return productId;
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    asOwner = await signIn(shop, Role.Owner);
    pizza = (await makeProduct(shop.scope, 11.65, PUBLISHED)).productId;
    drink = (await makeProduct(shop.scope, 3, PUBLISHED)).productId;
    for (const productId of [pizza, drink]) {
        await dishesOf(shop.scope).createDishDetails({
            product_id: productId,
        });
    }
});

afterAll(async () => {
    await shop.stop();
});

describe('a new package', () => {
    it('is a draft product of its own type', async () => {
        const id = await makePackage();
        const { data } = await shop.scope.resolve('query').graph({
            entity: 'product',
            fields: ['status', 'type.value'],
            filters: { id },
        });
        expect(data[0]).toMatchObject({
            status: ProductStatus.DRAFT,
            type: { value: PACKAGE_TYPE },
        });
        await makePackage();
        expect(
            await shop.scope
                .resolve(Modules.PRODUCT)
                .listProductTypes({ value: PACKAGE_TYPE }),
        ).toHaveLength(1);
    });
});

describe('saving a package', () => {
    it('keeps every field, and makes a version only when one changed', async () => {
        const id = await makePackage();
        const photo = { address: '/foto.jpg', photo_id: '4' };
        const change = {
            description: 'Twee pizza’s en een drankje. Om te delen.',
            handle: `pakket-${crypto.randomUUID()}`,
            items: [
                { amount: 1, product_id: drink },
                { amount: 3, product_id: pizza },
            ],
            photos: [{ ...photo, alternativeText: 'Pakket' }],
            position: 5,
            price: { priceCents: 3000, rule: PriceRule.FixedPrice },
            publish_at: '2099-01-02T10:00:00.000Z',
            search_description: 'Voor Google',
            search_title: 'Titel voor Google',
            square_photo: photo,
            subtitle: 'Voor drie',
            title: 'Ander pakket',
        } satisfies PackageChange;
        const saved = await save(id, change);
        expect(saved.fields).toContain('items');
        expect(await readPackageContent(shop.scope, id)).toMatchObject({
            description: change.description,
            details: {
                position: 5,
                price_rule: PriceRule.FixedPrice,
                publish_at: change.publish_at,
                search_description: change.search_description,
                search_title: change.search_title,
                square_photo: photo,
                subtitle: 'Voor drie',
                value: 3000,
            },
            handle: change.handle,
            items: [
                { amount: 1, position: 0, product_id: drink },
                { amount: 3, position: 1, product_id: pizza },
            ],
            photos: change.photos,
            title: 'Ander pakket',
        });
        const version = await readLastVersionId(shop.scope, id);
        expect((await save(id, change)).fields).toEqual([]);
        expect(await readLastVersionId(shop.scope, id)).toBe(version);
    });

    it('refuses the second of two owners', async () => {
        const id = await makePackage();
        const seen = await readLastVersionId(shop.scope, id);
        await save(id, { title: 'Van de eerste' }, seen);
        const problem = await problemOf(
            save(id, { title: 'Van de tweede' }, seen),
        );
        expect(problem?.code).toBe(ProblemCode.ChangedMeanwhile);
    });

    it('takes only dishes, never a package or something unknown', async () => {
        const inside = await makePackage();
        for (const product_id of [inside, 'prod_unknown']) {
            const problem = await problemOf(
                makePackage({ items: [{ amount: 1, product_id }] }),
            );
            expect(problem?.code).toBe(ProblemCode.DetailsMissing);
        }
    });

    it('leaves nothing behind when it is refused', async () => {
        const products = shop.scope.resolve(Modules.PRODUCT);
        const packages = shop.scope.resolve<PackagesService>(PACKAGES_MODULE);
        const count = async () => [
            (await products.listProducts({}, { take: null })).length,
            (await packages.listPackageDetails({})).length,
        ];
        const before = await count();
        await problemOf(
            makePackage({ items: [{ amount: 1, product_id: 'prod_no' }] }),
        );
        expect(await count()).toEqual(before);
    });
});

describe('publishing a package', () => {
    it('is refused with the name of a draft dish', async () => {
        const { productId: draft } = await makeProduct(shop.scope, 5);
        const id = await makePackage({
            items: [
                { amount: 1, product_id: pizza },
                { amount: 1, product_id: draft },
            ],
        });
        expect(await problemOf(save(id, PUBLISHED))).toMatchObject({
            code: ProblemCode.DishOff,
            values: { dish: { id: draft, name: 'Verzonnen gerecht' } },
        });
        expect((await readPackageContent(shop.scope, id)).status).toBe(
            ProductStatus.DRAFT,
        );
    });
});

describe('the price of a package', () => {
    const items = () => [
        { amount: 2, product_id: pizza },
        { amount: 1, product_id: drink },
    ];

    it.each<[string, PackagePrice, number]>([
        ['the sum', { rule: PriceRule.Sum }, 2630],
        [
            'ten percent off',
            { percentHundredths: 1000, rule: PriceRule.Percent },
            2367,
        ],
        [
            'everything off',
            { percentHundredths: 10_000, rule: PriceRule.Percent },
            0,
        ],
        [
            'an amount off',
            { discountCents: 400, rule: PriceRule.FixedDiscount },
            2230,
        ],
        [
            'more off than it costs',
            { discountCents: 9000, rule: PriceRule.FixedDiscount },
            0,
        ],
        [
            'its own price',
            { priceCents: 2250, rule: PriceRule.FixedPrice },
            2250,
        ],
    ])('is %s, while editing and on the site', async (_name, price, cents) => {
        const calculated = await calculatePackage(shop.scope, {
            items: items(),
            price,
        });
        expect(calculated).toEqual({
            dishesCents: 2630,
            priceCents: cents,
            savingCents: 2630 - cents,
        });
        const id = await makePackage({ price });
        await save(id, PUBLISHED);
        const { packages } = await readCatalogue(shop.scope);
        expect(packages.find((one) => one.id === id)).toMatchObject({
            ...calculated,
            price,
        });
    });
});

describe('the addresses of packages', () => {
    it('make, read, price and change a package', async () => {
        const path = '/admin/shop/packages';
        const made = await asOwner('POST', path, {
            items: [{ amount: 1, product_id: pizza }],
            price: { percentHundredths: 1000, rule: PriceRule.Percent },
            title: 'Via het adres',
        });
        expect(made.status).toBe(200);
        const { productId } = made.answer as SavedPackage;
        const read = await asOwner('GET', `${path}/${productId}`);
        expect(read.answer).toMatchObject({
            id: productId,
            price: { percentHundredths: 1000, rule: PriceRule.Percent },
        });
        const { version } = read.answer as { version: string };
        expect(
            await asOwner('POST', `${path}/${productId}`, {
                change: { subtitle: 'Nieuw' },
                version,
            }),
        ).toMatchObject({
            answer: { fields: ['details.subtitle'] },
            status: 200,
        });
        expect(
            await asOwner('POST', `${path}/price`, {
                items: [{ amount: 1, product_id: pizza }],
                price: { rule: PriceRule.Sum },
            }),
        ).toMatchObject({ answer: { priceCents: 1165 } });
        expect((await asOwner('GET', path)).answer).toMatchObject({
            packages: like.arrayContaining([
                like.objectContaining({ id: productId }),
            ]),
        });
    });

    it('are read by staff and written by the owner', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const path = '/admin/shop/packages';
        expect((await asStaff('GET', path)).status).toBe(200);
        expect(
            (
                await asStaff('POST', path, {
                    items: [{ amount: 1, product_id: pizza }],
                    title: 'Van staff',
                })
            ).status,
        ).toBe(403);
    });
});
