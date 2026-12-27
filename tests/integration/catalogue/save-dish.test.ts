import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import { copyDish } from '@minomarkt/medusa/src/workflows/catalogue/copy-dish';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import {
    type SavedDish,
    saveDish,
} from '@minomarkt/medusa/src/workflows/catalogue/save-dish';
import type { DishChange } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { readDishContent } from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { ProblemCode, ShopProblem } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { DishUnit, TermKind } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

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
    signIn,
} from './catalogue.ts';

let shop: StartedShop;
let owner: StaffPerson;
let asOwner: Awaited<ReturnType<typeof signIn>>;
let categoryId: string;

async function save(
    productId: string | null,
    change: DishChange,
    version?: string | null,
): Promise<SavedDish> {
    const seen =
        version === undefined && productId !== null
            ? await readLastVersionId(shop.scope, productId)
            : (version ?? null);
    const { result } = await saveDish(shop.scope).run({
        input: { ...actOf(owner), change, productId, version: seen },
    });
    return result;
}

async function makeDish(change: DishChange = {}): Promise<string> {
    const { productId } = await save(null, {
        category_ids: [categoryId],
        price_cents: 950,
        title: 'Verzonnen gerecht',
        vat_class: VatClass.Low,
        ...change,
    });
    return productId;
}

function missingFields(problem: ShopProblem | null): string[] {
    return problem?.code === ProblemCode.DetailsMissing
        ? problem.values.fields.map(({ field }) => field)
        : [];
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    asOwner = await signIn(shop, Role.Owner);
    categoryId = await makeCategory(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('a new dish', () => {
    it('is a draft with one variant, in the shop and for pickup', async () => {
        const id = await makeDish();
        const { data } = await shop.scope.resolve('query').graph({
            entity: 'product',
            fields: [
                'status',
                'variants.id',
                'sales_channels.id',
                'shipping_profile.id',
            ],
            filters: { id },
        });
        expect(data[0]).toMatchObject({
            sales_channels: [expect.anything() as unknown],
            shipping_profile: expect.anything() as unknown,
            status: ProductStatus.DRAFT,
            variants: [expect.anything() as unknown],
        });
    });

    it('gets an address of its own', async () => {
        const [one, other] = [await makeDish(), await makeDish()];
        const handles = await Promise.all(
            [one, other].map(
                async (id) => (await readDishContent(shop.scope, id)).handle,
            ),
        );
        expect(new Set(handles).size).toBe(2);
    });
});

describe('saving a dish', () => {
    it('keeps every field', async () => {
        const id = await makeDish();
        const extra = await makeDish();
        const termIds = [
            await makeTerm(shop.scope),
            await makeTerm(shop.scope, TermKind.Diet),
        ].toSorted();
        const change = {
            description: 'Lange tekst',
            details: {
                deposit_cents: 25,
                extras: [extra],
                hidden: true,
                low_stock_at: 4,
                mail_note: 'Bewaar dit koel.',
                one_per_order: true,
                order_until: '2027-01-08T10:00:00.000Z',
                packaged: true,
                position: 7,
                preorder_day: '2027-01-09',
                publish_at: '2027-01-02T10:00:00.000Z',
                related_address: '/product-category/proef-dranken/',
                related_button: 'Bekijk',
                related_new_tab: true,
                related_text: 'Lekker erbij',
                related_title: 'Erbij',
                search_description: 'Voor Google',
                search_title: 'Titel voor Google',
                unit: DishUnit.Kilo,
                usage_text: 'Tien minuten in de oven',
            },
            handle: `verzonnen-${id.toLowerCase().replaceAll('_', '-')}`,
            photos: [
                {
                    address: '/verzonnen.jpg',
                    alternativeText: 'Een verzonnen foto',
                    height: 600,
                    photo_id: '12',
                    width: 800,
                },
            ],
            price_cents: 1050,
            product_number: `PROEF-${id}`,
            subtitle: 'Korte tekst',
            term_ids: termIds,
            title: 'Andere naam',
            vat_class: VatClass.High,
            weight: 350,
        } satisfies DishChange;
        const result = await save(id, { ...change, allergens_checked: true });
        const { details, ...content } = await readDishContent(shop.scope, id);
        const { details: wanted, ...rest } = change;
        expect(content).toMatchObject(rest);
        expect(details).toMatchObject({
            ...wanted,
            allergens_checked_at: expect.any(String) as unknown,
            allergens_checked_by: owner.id,
        });
        expect(result.isPreorderWithoutStock).toBe(true);
        const rules = await shop.scope
            .resolve(Modules.TAX)
            .listTaxRateRules({ reference_id: id });
        expect(rules).toHaveLength(1);
    });

    it('writes one version and one row of prices per real change', async () => {
        const id = await makeDish();
        await save(id, { price_cents: 1100 });
        const version = await readLastVersionId(shop.scope, id);
        await expect(save(id, { price_cents: 1100 })).resolves.toMatchObject({
            fields: [],
        });
        expect(await readLastVersionId(shop.scope, id)).toBe(version);
        const [variant] = await shop.scope
            .resolve(Modules.PRODUCT)
            .listProductVariants({ product_id: id });
        const rows = await dishesOf(shop.scope).listPriceChanges(
            { variant_id: variant?.id },
            { order: { created_at: 'ASC' } },
        );
        expect(rows.map(({ price_cents }) => price_cents)).toEqual([950, 1100]);
    });

    it('forgets the planned moment once it is published', async () => {
        const id = await makeDish({
            details: { publish_at: '2027-01-02T10:00:00.000Z' },
        });
        await save(id, { status: ProductStatus.PUBLISHED });
        const { details } = await readDishContent(shop.scope, id);
        expect(details?.publish_at).toBeNull();
    });
});

describe('a refusal', () => {
    it('names everything that publishing still needs', async () => {
        const { productId } = await save(null, { title: 'Alleen een naam' });
        const problem = await problemOf(
            save(productId, { status: ProductStatus.PUBLISHED }),
        );
        expect(missingFields(problem)).toEqual([
            'vat_class',
            'price_cents',
            'category_ids',
        ]);
    });

    it.each([
        [{ preorder_day: '2027-01-09' }, 'details.order_until'],
        [{ order_until: '2027-01-08T10:00:00.000Z' }, 'details.preorder_day'],
    ])('names the other half of a preorder: %j', async (details, field) => {
        const id = await makeDish();
        const problem = await problemOf(save(id, { details }));
        expect(missingFields(problem)).toEqual([field]);
    });

    it('keeps a preorder from going below zero', async () => {
        const id = await makeDish({ allow_backorder: true });
        const details = {
            order_until: '2027-01-08T10:00:00.000Z',
            preorder_day: '2027-01-09',
        };
        const problem = await problemOf(save(id, { details }));
        expect(missingFields(problem)).toEqual(['allow_backorder']);
    });

    it('comes for an address, number or term that cannot be', async () => {
        const [one, other] = [
            await makeDish({ product_number: 'PROEF-DUBBEL' }),
            await makeDish(),
        ];
        const { handle } = await readDishContent(shop.scope, one);
        const refused = async (change: DishChange) =>
            missingFields(await problemOf(save(other, change)));
        expect(await refused({ handle })).toEqual(['handle']);
        expect(await refused({ product_number: 'PROEF-DUBBEL' })).toEqual([
            'product_number',
        ]);
        expect(await refused({ term_ids: ['gone'] })).toEqual(['term_ids']);
        expect(await refused({ details: { extras: [other] } })).toEqual([
            'details.extras',
        ]);
    });
});

describe('two people', () => {
    it('cannot save over each other', async () => {
        const id = await makeDish();
        const seen = await readLastVersionId(shop.scope, id);
        const results = await Promise.allSettled([
            save(id, { price_cents: 1000 }, seen),
            save(id, { price_cents: 1200 }, seen),
        ]);
        expect(results.map(({ status }) => status).toSorted()).toEqual([
            'fulfilled',
            'rejected',
        ]);
        const problem = await problemOf(save(id, { title: 'Te laat' }, seen));
        expect(problem).toMatchObject({
            code: ProblemCode.ChangedMeanwhile,
            values: { person: owner.name },
        });
    });
});

describe('a save that fails halfway', () => {
    it('leaves the dish as it was', async () => {
        const id = await makeDish({
            photos: [
                { address: '/een.jpg', alternativeText: '', photo_id: '1' },
            ],
            term_ids: [await makeTerm(shop.scope)],
        });
        const before = await readDishContent(shop.scope, id);
        const fault = vi
            .spyOn(dishesOf(shop.scope), 'updateDishDetails')
            .mockRejectedValueOnce(new Error('Invented fault'));
        await expect(
            save(id, {
                category_ids: [],
                photos: [],
                price_cents: 1500,
                term_ids: [],
                title: 'Halverwege',
                vat_class: VatClass.High,
            }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        fault.mockRestore();
        expect(await readDishContent(shop.scope, id)).toEqual(before);
    });
});

describe('a copy', () => {
    it('is a draft without number, moment and what is off', async () => {
        const id = await makeDish({ product_number: 'PROEF-ORIGINEEL' });
        const group = await makeGroup(shop.scope, [1]);
        await choicesOf(shop.scope).createDishChoiceGroups({
            group_id: group.groupId,
            product_id: id,
        });
        await choicesOf(shop.scope).createDishChoices({
            available: false,
            choice_id: group.choiceIds[0],
            label: 'Eigen naam',
            off_until: new Date('2027-01-10T23:00:00Z'),
            product_id: id,
        });
        await save(id, { status: ProductStatus.PUBLISHED });
        const { result } = await copyDish(shop.scope).run({
            input: { ...actOf(owner), productId: id },
        });
        const original = await readDishContent(shop.scope, id);
        const copy = await readDishContent(shop.scope, result.productId);
        expect(copy).toMatchObject({
            category_ids: original.category_ids,
            choice_groups: original.choice_groups,
            price_cents: original.price_cents,
            product_number: null,
            status: ProductStatus.DRAFT,
            vat_class: original.vat_class,
        });
        expect(copy.handle).not.toBe(original.handle);
        const rows = await choicesOf(shop.scope).listDishChoices({
            product_id: result.productId,
        });
        expect(rows).toMatchObject([
            { available: null, label: 'Eigen naam', off_until: null },
        ]);
    });
});

describe('the addresses', () => {
    it('ask before an unchecked dish is published', async () => {
        const id = await makeDish();
        const version = await readLastVersionId(shop.scope, id);
        const path = `/admin/shop/dishes/${id}`;
        const change = { status: ProductStatus.PUBLISHED };
        const asked = await asOwner('POST', path, { change, version });
        const problem = ShopProblem.parse(asked.answer);
        if (problem.code !== ProblemCode.NeedsConfirmation) {
            throw new Error(`Another answer: ${problem.code}`);
        }
        const { code: confirmation } = problem.values;
        expect((await asOwner('POST', path, { confirmation })).status).toBe(
            200,
        );
        expect((await readDishContent(shop.scope, id)).status).toBe(
            ProductStatus.PUBLISHED,
        );
        expect((await asOwner('POST', path, { confirmation })).status).toBe(
            409,
        );
    });

    it("refuse in Medusa's own screen with a sentence", async () => {
        const { productId } = await save(null, { title: 'Zonder tarief' });
        const path = `/admin/products/${productId}`;
        const status = ProductStatus.PUBLISHED;
        expect(await asOwner('POST', path, { status })).toMatchObject({
            answer: {
                message: expect.stringContaining('een btw-tarief') as unknown,
            },
            status: 400,
        });
        const id = await makeDish();
        expect(
            await asOwner('POST', `/admin/products/${id}`, { status }),
        ).toMatchObject({
            answer: {
                message: expect.stringContaining('allergenen') as unknown,
            },
            status: 400,
        });
        expect(
            await asOwner('POST', path, { title: 'Via Medusa' }),
        ).toMatchObject({ status: 200 });
    });

    it('name the field that was emptied', async () => {
        const asOther = await signIn(shop, Role.Owner);
        const id = await makeDish();
        const version = await readLastVersionId(shop.scope, id);
        const { answer } = await asOther('POST', `/admin/shop/dishes/${id}`, {
            change: { title: null },
            version,
        });
        expect(missingFields(ShopProblem.parse(answer))).toEqual([
            'change.title',
        ]);
    });

    it("forget the planned moment in Medusa's own screen", async () => {
        const asOther = await signIn(shop, Role.Owner);
        const id = await makeDish({
            allergens_checked: true,
            details: { publish_at: '2027-03-01T10:00:00.000Z' },
        });
        const { status } = await asOther('POST', `/admin/products/${id}`, {
            status: ProductStatus.PUBLISHED,
        });
        expect(status).toBe(200);
        const { details } = await readDishContent(shop.scope, id);
        expect(details?.publish_at).toBeNull();
        const refused = await asOther('POST', `/admin/products/${id}`, {
            metadata: { google_id: '1' },
        });
        expect(refused.status).toBe(400);
    });

    it('keep a dish that is in a package, and say which', async () => {
        const id = await makeDish();
        const pack = await makeProduct(shop.scope, 1);
        const packages = shop.scope.resolve<PackagesService>(PACKAGES_MODULE);
        const item = await packages.createPackageItems({
            package_id: pack.productId,
            product_id: id,
        });
        const path = `/admin/products/${id}`;
        expect(await asOwner('DELETE', path)).toMatchObject({
            answer: {
                message: expect.stringContaining(
                    'Verzonnen gerecht',
                ) as unknown,
            },
            status: 400,
        });
        await packages.deletePackageItems([item.id]);
        expect((await asOwner('DELETE', path)).status).toBe(200);
    });

    it('keep the hidden products of the shop', async () => {
        const [hidden] = await shop.scope
            .resolve(Modules.PRODUCT)
            .listProducts({ handle: 'keuzes' });
        const path = `/admin/products/${hidden?.id}`;
        expect((await asOwner('DELETE', path)).status).toBe(400);
    });

    it('refuse staff', async () => {
        const asStaff = await signIn(shop, Role.Staff);
        const body = { title: 'Verzonnen' };
        expect((await asStaff('POST', '/admin/shop/dishes', body)).status).toBe(
            403,
        );
        expect((await asStaff('GET', '/admin/shop/dishes')).status).toBe(200);
    });
});
