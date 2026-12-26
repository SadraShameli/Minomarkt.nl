import {
    createInventoryLevelsWorkflow,
    createProductCategoriesWorkflow,
    createProductsWorkflow,
    createProductTagsWorkflow,
} from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    ProductStatus,
} from '@medusajs/framework/utils';
import { toEuros } from '@minomarkt/money';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { VatClass } from '@minomarkt/shared/values/order';

import { Availability } from '../../../../infra/start-data/data/choices.ts';
import {
    categories,
    type CategoryKey,
    type Dish,
    dishes,
    PublishState,
    type TagKey,
    tags,
} from '../../../../infra/start-data/data/dishes.ts';
import type { Moment } from '../../../../infra/start-data/data/moment.ts';
import { DISH_MODULE } from '../modules/dish';
import type { DishService } from '../modules/dish/service';

type Container = ExecArgs['container'];

const ONLY_OPTION = 'Uitvoering';
const ONLY_VALUE = 'Standaard';
const MIDNIGHT = '00:00';

const PRODUCT_STATES = {
    [PublishState.Draft]: ProductStatus.DRAFT,
    [PublishState.Published]: ProductStatus.PUBLISHED,
} as const satisfies Record<PublishState, ProductStatus>;

interface Places {
    readonly categoryIds: ReadonlyMap<CategoryKey, string>;
    readonly salesChannelId: string;
    readonly tagIds: ReadonlyMap<TagKey, string>;
}

function pick<Key>(
    ids: ReadonlyMap<Key, string>,
    keys: readonly Key[],
): string[] {
    return keys.flatMap((key) => ids.get(key) ?? []);
}

async function ensureCategories(
    container: Container,
): Promise<ReadonlyMap<CategoryKey, string>> {
    const service = container.resolve(Modules.PRODUCT);
    const read = async (): Promise<ReadonlyMap<string, string>> => {
        const known = await service.listProductCategories(
            { handle: categories.map(({ address }) => address) },
            { take: categories.length },
        );
        return new Map(known.map(({ handle, id }) => [handle, id]));
    };
    const known = await read();
    const missing = categories.filter(({ address }) => !known.has(address));
    if (missing.length > 0) {
        await createProductCategoriesWorkflow(container).run({
            input: {
                product_categories: missing.map((category) => ({
                    description: category.text,
                    handle: category.address,
                    is_active: true,
                    metadata: {
                        hidden_places: category.hiddenPlaces,
                        home_name: category.homeName,
                        home_position: category.homePosition,
                        kind: category.kind,
                        search_description: category.searchDescription,
                        search_title: category.searchTitle,
                    },
                    name: category.name,
                    rank: categories.indexOf(category),
                })),
            },
        });
    }
    const ids = await read();
    return new Map(
        categories.flatMap(({ address, key }) => {
            const id = ids.get(address);
            return id ? [[key, id] as const] : [];
        }),
    );
}

async function ensureTags(
    container: Container,
): Promise<ReadonlyMap<TagKey, string>> {
    const service = container.resolve(Modules.PRODUCT);
    const read = async (): Promise<ReadonlyMap<string, string>> => {
        const known = await service.listProductTags({
            value: tags.map(({ name }) => name),
        });
        return new Map(known.map(({ id, value }) => [value, id]));
    };
    const known = await read();
    const missing = tags.filter(({ name }) => !known.has(name));
    if (missing.length > 0) {
        await createProductTagsWorkflow(container).run({
            input: {
                product_tags: missing.map(({ name }) => ({ value: name })),
            },
        });
    }
    const ids = await read();
    return new Map(
        tags.flatMap(({ key, name }) => {
            const id = ids.get(name);
            return id ? [[key, id] as const] : [];
        }),
    );
}

async function readSalesChannel(container: Container): Promise<string> {
    const [store] = await container.resolve(Modules.STORE).listStores();
    const id = store?.default_sales_channel_id;
    if (!id) {
        throw new Error('The shop has no sales channel');
    }
    return id;
}

function describeProduct(dish: Dish, places: Places) {
    return {
        category_ids: pick(places.categoryIds, dish.categories),
        description: dish.text,
        handle: dish.address,
        options: [{ title: ONLY_OPTION, values: [ONLY_VALUE] }],
        sales_channels: [{ id: places.salesChannelId }],
        status: PRODUCT_STATES[dish.state],
        subtitle: dish.shortText,
        tag_ids: pick(places.tagIds, dish.tags),
        title: dish.name,
        variants: [
            {
                allow_backorder: dish.allowBackorder,
                manage_inventory: dish.stock !== null,
                options: { [ONLY_OPTION]: ONLY_VALUE },
                prices: [
                    {
                        amount: Number(toEuros(dish.priceCents)),
                        currency_code: 'eur',
                    },
                ],
                sku: dish.number,
                title: dish.name,
                weight: dish.weightGrams ?? undefined,
            },
        ],
    };
}

async function ensureDishes(
    container: Container,
    places: Places,
): Promise<void> {
    const known = await container.resolve(Modules.PRODUCT).listProducts(
        { handle: dishes.map(({ address }) => address) },
        { select: ['handle'], take: dishes.length },
    );
    const handles = new Set(known.map(({ handle }) => handle));
    const missing = dishes.filter(({ address }) => !handles.has(address));
    if (missing.length > 0) {
        await createProductsWorkflow(container).run({
            input: {
                products: missing.map((dish) => describeProduct(dish, places)),
            },
        });
    }
}

async function readDishIds(
    container: Container,
): Promise<ReadonlyMap<string, string>> {
    const products = await container.resolve(Modules.PRODUCT).listProducts(
        { handle: dishes.map(({ address }) => address) },
        { select: ['handle', 'id'], take: dishes.length },
    );
    const idOf = new Map(products.map(({ handle, id }) => [handle, id]));
    return new Map(
        dishes.flatMap(({ address, key }) => {
            const id = idOf.get(address);
            return id === undefined ? [] : [[key, id] as const];
        }),
    );
}

function describeDetails(
    dish: Dish,
    position: number,
    dishIds: ReadonlyMap<string, string>,
    now: Date,
) {
    const today = dayOf(now);
    const toDate = ({ daysFromNow, time }: Moment): Date =>
        momentOf(addDays(today, daysFromNow), time);
    return {
        allergens_checked_at: dish.areAllergensChecked ? now : null,
        available: dish.availability !== Availability.Off,
        deposit_cents: dish.depositCents ?? 0,
        extras: pick(dishIds, dish.extras),
        hidden: dish.isHidden,
        low_stock_at: dish.lowStockAt,
        mail_note: dish.noteInMail || null,
        off_until:
            dish.availability === Availability.OffUntilTomorrow
                ? momentOf(addDays(today, 1), MIDNIGHT)
                : null,
        one_per_order: dish.isOncePerOrder,
        order_until: dish.preorder ? toDate(dish.preorder.orderUntil) : null,
        packaged: dish.isPackaged,
        position,
        preorder_day: dish.preorder
            ? addDays(today, dish.preorder.pickupInDays)
            : null,
        publish_at: dish.publishAt ? toDate(dish.publishAt) : null,
        related_address: dish.related?.button.address ?? null,
        related_button: dish.related?.button.text ?? null,
        related_new_tab: dish.related?.button.opensNewTab ?? false,
        related_text: dish.related?.text ?? null,
        related_title: dish.related?.title ?? null,
        search_description: dish.searchDescription || null,
        search_title: dish.searchTitle || null,
        unit: dish.unit,
        usage_text: dish.usage || null,
    };
}

async function ensureDetails(
    container: Container,
    dishIds: ReadonlyMap<string, string>,
): Promise<void> {
    const service = container.resolve<DishService>(DISH_MODULE);
    const known = await service.listDishDetails(
        { product_id: [...dishIds.values()] },
        { select: ['id', 'product_id'], take: dishes.length },
    );
    const withDetails = new Set(known.map((row) => row.product_id));
    const now = new Date();
    await service.createDishDetails(
        dishes.flatMap((dish, position) => {
            const id = dishIds.get(dish.key);
            return id === undefined || withDetails.has(id)
                ? []
                : [
                      {
                          ...describeDetails(dish, position, dishIds, now),
                          product_id: id,
                      },
                  ];
        }),
    );
}

async function ensureVat(
    container: Container,
    dishIds: ReadonlyMap<string, string>,
): Promise<void> {
    const service = container.resolve(Modules.TAX);
    const rates = await service.listTaxRates({
        code: Object.values(VatClass),
    });
    const known = await service.listTaxRateRules(
        { reference_id: [...dishIds.values()] },
        { take: dishes.length },
    );
    const withVat = new Set(known.map((rule) => rule.reference_id));
    const missing = dishes.flatMap(({ key, vat }) => {
        const id = dishIds.get(key);
        const rate = rates.find(({ code }) => code === vat);
        return id === undefined || rate === undefined || withVat.has(id)
            ? []
            : [
                  {
                      reference: 'product',
                      reference_id: id,
                      tax_rate_id: rate.id,
                  },
              ];
    });
    if (missing.length > 0) {
        await service.createTaxRateRules(missing);
    }
}

async function ensureShippingProfile(
    container: Container,
    shippingProfileId: string,
): Promise<void> {
    const { data: products } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'shipping_profile.id'],
            filters: { handle: dishes.map(({ address }) => address) },
        });
    const missing = products.filter(
        ({ shipping_profile: profile }) => !profile,
    );
    if (missing.length > 0) {
        await container.resolve(ContainerRegistrationKeys.LINK).create(
            missing.map(({ id }) => ({
                [Modules.PRODUCT]: { product_id: id },
                [Modules.FULFILLMENT]: {
                    shipping_profile_id: shippingProfileId,
                },
            })),
        );
    }
}

async function ensureStock(
    container: Container,
    locationId: string,
): Promise<void> {
    const counted = dishes.flatMap(({ number, stock }) =>
        stock === null ? [] : [{ number, stock }],
    );
    const inventory = container.resolve(Modules.INVENTORY);
    const items = await inventory.listInventoryItems(
        { sku: counted.map(({ number }) => number) },
        { take: counted.length },
    );
    const levels = await inventory.listInventoryLevels(
        {
            inventory_item_id: items.map(({ id }) => id),
            location_id: locationId,
        },
        { take: counted.length },
    );
    const known = new Set(levels.map(({ inventory_item_id: id }) => id));
    const missing = items.flatMap(({ id, sku }) => {
        const dish = counted.find(({ number }) => number === sku);
        return dish && !known.has(id)
            ? [
                  {
                      inventory_item_id: id,
                      location_id: locationId,
                      stocked_quantity: dish.stock,
                  },
              ]
            : [];
    });
    if (missing.length > 0) {
        await createInventoryLevelsWorkflow(container).run({
            input: { inventory_levels: missing },
        });
    }
}

export default async function loadCatalogue({
    container,
}: ExecArgs): Promise<void> {
    const [shippingProfile] = await container
        .resolve(Modules.FULFILLMENT)
        .listShippingProfiles();
    const [location] = await container
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({});
    await ensureDishes(container, {
        categoryIds: await ensureCategories(container),
        salesChannelId: await readSalesChannel(container),
        tagIds: await ensureTags(container),
    });
    const dishIds = await readDishIds(container);
    await ensureDetails(container, dishIds);
    await ensureVat(container, dishIds);
    if (shippingProfile) {
        await ensureShippingProfile(container, shippingProfile.id);
    }
    if (location) {
        await ensureStock(container, location.id);
    }
    if (!location || !shippingProfile) {
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn(
                'Overgeslagen: voorraad en afhalen, want shop-base.ts is er nog niet',
            );
    }
}
