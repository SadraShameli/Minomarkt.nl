import { ProductStatus } from '@medusajs/framework/utils';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { publishPlanned } from '@minomarkt/medusa/src/workflows/catalogue/publish-planned';
import { readLastVersionId } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { saveDish } from '@minomarkt/medusa/src/workflows/catalogue/save-dish';
import { savePackage } from '@minomarkt/medusa/src/workflows/catalogue/save-package';
import type { DishChange } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import {
    readDishContent,
    readPackageContent,
} from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import { actOf, makeCategory, makeOwner, signIn } from './catalogue.ts';

const PLANNED = '2099-03-01T10:00:00.000Z';
const BEFORE = new Date('2099-03-01T09:59:00.000Z');
const AFTER = new Date('2099-03-01T10:05:00.000Z');

let shop: StartedShop;
let owner: StaffPerson;
let categoryId: string;

async function saveOne(
    productId: string | null,
    change: DishChange,
): Promise<string> {
    const version =
        productId === null
            ? null
            : await readLastVersionId(shop.scope, productId);
    const { result } = await saveDish(shop.scope).run({
        input: { ...actOf(owner), change, productId, version },
    });
    return result.productId;
}

function planDish(change: DishChange = {}): Promise<string> {
    return saveOne(null, {
        category_ids: [categoryId],
        details: { publish_at: PLANNED },
        price_cents: 950,
        title: 'Verzonnen gerecht',
        vat_class: VatClass.Low,
        ...change,
    });
}

async function planPackage(dishId: string): Promise<string> {
    const { result } = await savePackage(shop.scope).run({
        input: {
            ...actOf(owner),
            change: {
                items: [{ amount: 1, product_id: dishId }],
                publish_at: PLANNED,
                title: 'Verzonnen pakket',
            },
            productId: null,
            version: null,
        },
    });
    return result.productId;
}

async function alertsAbout(productId: string): Promise<number> {
    const rows = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages({
            key: { $like: `alert:publish_refused:${productId}:%:dashboard` },
        });
    return rows.length;
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    categoryId = await makeCategory(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('planned publishing', () => {
    it('waits for its time, and publishes a dish with its package', async () => {
        const dish = await planDish();
        const pack = await planPackage(dish);
        expect((await publishPlanned(shop.scope, BEFORE)).published).toBe(0);
        expect(await publishPlanned(shop.scope, AFTER)).toMatchObject({
            published: 2,
            refused: 0,
        });
        for (const content of [
            await readDishContent(shop.scope, dish),
            await readPackageContent(shop.scope, pack),
        ]) {
            expect(content.status).toBe(ProductStatus.PUBLISHED);
            expect(content.details.publish_at).toBeNull();
        }
        expect((await publishPlanned(shop.scope, AFTER)).published).toBe(0);
    });

    it('leaves a refused dish a draft, with one alert, until it is right', async () => {
        const dish = await saveOne(null, {
            category_ids: [categoryId],
            details: { publish_at: PLANNED },
            price_cents: 950,
            title: 'Zonder btw',
        });
        await publishPlanned(shop.scope, AFTER);
        await publishPlanned(shop.scope, AFTER);
        expect((await readDishContent(shop.scope, dish)).status).toBe(
            ProductStatus.DRAFT,
        );
        expect(await alertsAbout(dish)).toBe(1);

        await saveOne(dish, { vat_class: VatClass.Low });
        await publishPlanned(shop.scope, AFTER);
        expect((await readDishContent(shop.scope, dish)).status).toBe(
            ProductStatus.PUBLISHED,
        );
        expect(await alertsAbout(dish)).toBe(1);
    });

    it('refuses a package with a draft dish', async () => {
        const pack = await planPackage(
            await planDish({ details: { publish_at: null } }),
        );
        expect(await publishPlanned(shop.scope, AFTER)).toMatchObject({
            refused: 1,
        });
        expect((await readPackageContent(shop.scope, pack)).status).toBe(
            ProductStatus.DRAFT,
        );
        expect(await alertsAbout(pack)).toBe(1);
    });

    it('keeps a dish back that is no longer planned', async () => {
        const dish = await planDish();
        await saveOne(dish, { details: { publish_at: null } });
        await publishPlanned(shop.scope, AFTER);
        expect((await readDishContent(shop.scope, dish)).status).toBe(
            ProductStatus.DRAFT,
        );
    });

    it('asks about unchecked allergens when the owner plans', async () => {
        const dish = await planDish({ details: { publish_at: null } });
        const asOwner = await signIn(shop, Role.Owner);
        const { answer } = await asOwner('POST', `/admin/shop/dishes/${dish}`, {
            change: { details: { publish_at: PLANNED } },
            version: await readLastVersionId(shop.scope, dish),
        });
        expect(ShopProblem.parse(answer).code).toBe(
            ProblemCode.NeedsConfirmation,
        );
    });
});
