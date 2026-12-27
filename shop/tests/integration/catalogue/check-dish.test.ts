import { randomUUID } from 'node:crypto';

import type { SubscriberArgs } from '@medusajs/framework';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    AlertKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { VatClass } from '@minomarkt/shared/values/order';
import { addDays } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { watchDishes } from '../../../apps/medusa/src/jobs/offers.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import listener from '../../../apps/medusa/src/subscribers/catalogue/dish-alerts.ts';
import { checkDishes } from '../../../apps/medusa/src/workflows/catalogue/check-dish.ts';
import { readLastVersionId } from '../../../apps/medusa/src/workflows/catalogue/read-version.ts';
import { saveDish } from '../../../apps/medusa/src/workflows/catalogue/save-dish.ts';
import { savePackage } from '../../../apps/medusa/src/workflows/catalogue/save-package.ts';
import type { DishChange } from '../../../apps/medusa/src/workflows/catalogue/schemas.ts';
import { readDishVariantId } from '../../../apps/medusa/src/workflows/catalogue/dish-variant.ts';
import {
    readDishStock,
    setDishStock,
} from '../../../apps/medusa/src/workflows/catalogue/set-dish-stock.ts';
import { type StartedShop, startShop } from '../start.ts';
import { actOf, dishesOf, makeCategory, makeOwner } from './catalogue.ts';

const PREORDER_DAY = addDays(new Date(), 30).toISOString().slice(0, 10);
const ORDER_UNTIL = addDays(new Date(), 20).toISOString();

let shop: StartedShop;
let owner: StaffPerson;
let categoryId: string;

async function save(
    productId: string | null,
    change: DishChange,
): Promise<string> {
    const { result } = await saveDish(shop.scope).run({
        input: {
            ...actOf(owner),
            change,
            productId,
            version:
                productId === null
                    ? null
                    : await readLastVersionId(shop.scope, productId),
        },
    });
    return result.productId;
}

function newDraft(change: DishChange = {}): Promise<string> {
    return save(null, {
        allergens_checked: true,
        category_ids: [categoryId],
        handle: `verzonnen-${randomUUID()}`,
        price_cents: 950,
        title: 'Verzonnen gerecht',
        vat_class: VatClass.Low,
        ...change,
    });
}

async function newDish(change: DishChange = {}): Promise<string> {
    return save(await newDraft(change), { status: ProductStatus.PUBLISHED });
}

async function setStock(
    productId: string,
    number: number | null,
): Promise<void> {
    await setDishStock(shop.scope).run({
        input: {
            ...actOf(owner),
            productId,
            stock: {
                number,
                seen_number: (
                    await readDishStock(
                        shop.scope,
                        await readDishVariantId(shop.scope, productId),
                    )
                ).number,
                version: await readLastVersionId(shop.scope, productId),
            },
        },
    });
}

async function statesOf(
    kind: AlertKind,
    productId: string,
): Promise<MessageState[]> {
    const rows = await shop.scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            { key: { $like: `alert:${kind}:${productId}%:dashboard` } },
            { order: { created_at: 'ASC' } },
        );
    return rows.map(({ state }) => state);
}

async function takeVatAway(productId: string): Promise<void> {
    const taxes = shop.scope.resolve(Modules.TAX);
    const rules = await taxes.listTaxRateRules({ reference_id: productId });
    await taxes.deleteTaxRateRules(rules.map(({ id }) => id));
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    categoryId = await makeCategory(shop.scope);
});

afterAll(async () => {
    await shop?.stop();
});

describe('a dish without a VAT rate', () => {
    it('is told once, and again after it was put right', async () => {
        const dish = await newDish();
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toEqual([]);

        await takeVatAway(dish);
        await checkDishes(shop.scope, [dish]);
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toEqual([
            MessageState.Sent,
        ]);

        await save(dish, { vat_class: VatClass.Low });
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toEqual([
            MessageState.NotNeeded,
        ]);

        await takeVatAway(dish);
        await checkDishes(shop.scope, [dish]);
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toEqual([
            MessageState.NotNeeded,
            MessageState.Sent,
        ]);
    });

    it('is told once by checks at the same moment', async () => {
        const dish = await newDish();
        await takeVatAway(dish);
        await Promise.all([
            checkDishes(shop.scope, [dish]),
            checkDishes(shop.scope, [dish]),
            checkDishes(shop.scope),
        ]);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toHaveLength(1);
    });

    it('is told when the shop hears of a change', async () => {
        const dish = await newDish();
        await takeVatAway(dish);
        await listener({
            container: shop.scope,
            event: {
                data: { categoryIds: [], dishIds: [dish], packageIds: [] },
                name: ShopEvent.DishChanged,
            },
            pluginOptions: {},
        } as unknown as SubscriberArgs);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toHaveLength(1);
    });

    it('is told for a planned dish, and not for a draft', async () => {
        const draft = await newDraft();
        const planned = await newDraft({
            details: { publish_at: addDays(new Date(), 1).toISOString() },
        });
        await takeVatAway(draft);
        await takeVatAway(planned);
        await checkDishes(shop.scope, [draft, planned]);
        expect(await statesOf(AlertKind.DishNoVat, draft)).toEqual([]);
        expect(await statesOf(AlertKind.DishNoVat, planned)).toEqual([
            MessageState.Sent,
        ]);
    });

    it('is told by the job when the event was lost', async () => {
        const dish = await newDish();
        await takeVatAway(dish);
        await watchDishes(shop.scope);
        await watchDishes(shop.scope);
        expect(await statesOf(AlertKind.DishNoVat, dish)).toHaveLength(1);
    });
});

describe('a preorder without a stock number', () => {
    it('is told once, and again after it had a number', async () => {
        const dish = await newDish({
            details: { order_until: ORDER_UNTIL, preorder_day: PREORDER_DAY },
        });
        await checkDishes(shop.scope, [dish]);
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.PreorderNoLimit, dish)).toEqual([
            MessageState.Sent,
        ]);

        await setStock(dish, 0);
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.PreorderNoLimit, dish)).toEqual([
            MessageState.NotNeeded,
        ]);

        await setStock(dish, null);
        await checkDishes(shop.scope, [dish]);
        await checkDishes(shop.scope, [dish]);
        expect(await statesOf(AlertKind.PreorderNoLimit, dish)).toEqual([
            MessageState.NotNeeded,
            MessageState.Sent,
        ]);
    });

    it('is told by the job when the event was lost', async () => {
        const dish = await newDish();
        const [details] = await dishesOf(shop.scope).listDishDetails({
            product_id: dish,
        });
        await dishesOf(shop.scope).updateDishDetails({
            id: details?.id ?? '',
            preorder_day: PREORDER_DAY,
        });
        await watchDishes(shop.scope);
        expect(await statesOf(AlertKind.PreorderNoLimit, dish)).toEqual([
            MessageState.Sent,
        ]);
    });
});

it('leaves packages alone and checks nothing without dishes', async () => {
    const { result } = await savePackage(shop.scope).run({
        input: {
            ...actOf(owner),
            change: {
                items: [{ amount: 1, product_id: await newDish() }],
                title: 'Verzonnen pakket',
            },
            productId: null,
            version: null,
        },
    });
    await checkDishes(shop.scope);
    expect(await statesOf(AlertKind.DishNoVat, result.productId)).toEqual([]);
    expect(await checkDishes(shop.scope, [])).toEqual({});
});
