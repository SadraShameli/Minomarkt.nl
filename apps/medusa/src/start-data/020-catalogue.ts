import {
    createProductCategoriesWorkflow,
    createProductTagsWorkflow,
    updateProductCategoriesWorkflow,
} from '@medusajs/core-flows';
import type { ExecArgs } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { Availability } from '@minomarkt/infra/start-data/data/choices';
import {
    categories,
    type CategoryKey,
    type Dish,
    dishes,
    PublishState,
    type TagKey,
    tags,
} from '@minomarkt/infra/start-data/data/dishes';
import type { PhotoKey } from '@minomarkt/infra/start-data/data/photos';
import { type TermKey, terms } from '@minomarkt/infra/start-data/data/terms';
import { addDays, dayOf } from '@minomarkt/shared/dates';

import { AvailabilityState } from '../workflows/catalogue/availability';
import { readLastVersionId } from '../workflows/catalogue/read-version';
import { saveDish } from '../workflows/catalogue/save-dish';
import { saveTerm } from '../workflows/catalogue/save-term';
import type { DishChange } from '../workflows/catalogue/schemas';
import { setAvailability } from '../workflows/catalogue/set-availability';
import { setDishStock } from '../workflows/catalogue/set-dish-stock';
import { readDishContent } from '../workflows/catalogue/write-version';
import {
    dateOf,
    type KnownPhoto,
    newAct,
    pick,
    readDishIds,
    readPhotos,
    readTermIds,
} from './example-shop';

type Container = ExecArgs['container'];
type Photos = ReadonlyMap<PhotoKey, KnownPhoto>;

const FIRST_OLD_NUMBER = 1001;

const PRODUCT_STATES = {
    [PublishState.Draft]: ProductStatus.DRAFT,
    [PublishState.Published]: ProductStatus.PUBLISHED,
} as const satisfies Record<PublishState, ProductStatus>;

const SWITCHES = {
    [Availability.Off]: AvailabilityState.Off,
    [Availability.OffUntilTomorrow]: AvailabilityState.OffUntilTomorrow,
    [Availability.On]: AvailabilityState.On,
} as const satisfies Record<Availability, AvailabilityState>;

interface Places {
    readonly categoryIds: ReadonlyMap<CategoryKey, string>;
    readonly tagIds: ReadonlyMap<TagKey, string>;
    readonly termIds: ReadonlyMap<TermKey, string>;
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
                        home_name_of: category.homeName && category.name,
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

async function ensureCategoryPhotos(
    container: Container,
    photos: Photos,
): Promise<void> {
    const rows = await container
        .resolve(Modules.PRODUCT)
        .listProductCategories(
            { handle: categories.map(({ address }) => address) },
            { select: ['handle', 'id', 'metadata'], take: categories.length },
        );
    for (const { address, photo: key } of categories) {
        const row = rows.find(({ handle }) => handle === address);
        const photo = key && photos.get(key);
        if (row && photo && !row.metadata?.photo_id) {
            await updateProductCategoriesWorkflow(container).run({
                input: {
                    selector: { id: row.id },
                    update: {
                        metadata: {
                            ...row.metadata,
                            photo_address: photo.address,
                            photo_id: photo.photo_id,
                        },
                    },
                },
            });
        }
    }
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

async function ensureTerms(container: Container): Promise<void> {
    const known = await readTermIds(container);
    const missing = terms.filter(({ key }) => !known.has(key));
    for (const term of missing) {
        const { address, description, kind, name, position } = term;
        await saveTerm(container).run({
            input: {
                ...newAct(),
                target: { kind, termId: null },
                wanted: { address, description, name, position },
            },
        });
    }
}

function photosOf({ photos: keys }: Dish, photos: Photos): KnownPhoto[] {
    return keys.flatMap((key) => photos.get(key) ?? []);
}

function describeDetails(dish: Dish): DishChange['details'] {
    return {
        deposit_cents: dish.depositCents ?? 0,
        hidden: dish.isHidden,
        low_stock_at: dish.lowStockAt,
        mail_note: dish.noteInMail || null,
        one_per_order: dish.isOncePerOrder,
        order_until: dish.preorder
            ? dateOf(dish.preorder.orderUntil).toISOString()
            : null,
        packaged: dish.isPackaged,
        position: dishes.findIndex(({ key }) => key === dish.key),
        preorder_day: dish.preorder
            ? addDays(dayOf(new Date()), dish.preorder.pickupInDays)
            : null,
        publish_at: dish.publishAt && dateOf(dish.publishAt).toISOString(),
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

function describeDish(dish: Dish, places: Places, photos: Photos): DishChange {
    return {
        allergens_checked: dish.areAllergensChecked,
        allow_backorder: dish.allowBackorder,
        category_ids: pick(places.categoryIds, dish.categories),
        description: dish.text || null,
        details: describeDetails(dish),
        handle: dish.address,
        photos: photosOf(dish, photos),
        price_cents: dish.priceCents,
        product_number: dish.number,
        status: PRODUCT_STATES[dish.state],
        subtitle: dish.shortText,
        tag_ids: pick(places.tagIds, dish.tags),
        term_ids: pick(places.termIds, dish.terms),
        title: dish.name,
        ...(dish.vat !== null && { vat_class: dish.vat }),
        weight: dish.weightGrams,
    };
}

async function makeDish(
    container: Container,
    dish: Dish,
    change: DishChange,
): Promise<void> {
    const { result } = await saveDish(container).run({
        input: { ...newAct(), change, productId: null, version: null },
    });
    const { productId } = result;
    const oldNumber =
        FIRST_OLD_NUMBER + dishes.findIndex(({ key }) => key === dish.key);
    await container
        .resolve(Modules.PRODUCT)
        .updateProducts(productId, { metadata: { google_id: `${oldNumber}` } });
    if (dish.stock !== null) {
        await setDishStock(container).run({
            input: {
                ...newAct(),
                productId,
                stock: {
                    number: dish.stock,
                    version: await readLastVersionId(container, productId),
                },
            },
        });
    }
    if (dish.availability !== Availability.On) {
        await setAvailability(container).run({
            input: {
                ...newAct(),
                id: productId,
                seen: AvailabilityState.On,
                wanted: SWITCHES[dish.availability],
            },
        });
    }
}

async function changeDish(
    container: Container,
    productId: string,
    change: DishChange,
): Promise<void> {
    await saveDish(container).run({
        input: {
            ...newAct(),
            change,
            productId,
            version: await readLastVersionId(container, productId),
        },
    });
}

async function ensureDishes(
    container: Container,
    places: Places,
    photos: Photos,
): Promise<void> {
    const known = await readDishIds(container);
    for (const dish of dishes) {
        const productId = known.get(dish.key);
        if (productId === undefined) {
            await makeDish(container, dish, describeDish(dish, places, photos));
            continue;
        }
        const wanted = photosOf(dish, photos);
        const stored = await readDishContent(container, productId);
        if (stored.photos.length === 0 && wanted.length > 0) {
            await changeDish(container, productId, { photos: wanted });
        }
    }
}

async function ensureExtras(container: Container): Promise<void> {
    const dishIds = await readDishIds(container);
    for (const { extras: keys, key } of dishes) {
        const productId = dishIds.get(key);
        const extras = pick(dishIds, keys);
        if (productId === undefined || extras.length === 0) {
            continue;
        }
        const { details } = await readDishContent(container, productId);
        if (details?.extras.length === 0) {
            await changeDish(container, productId, { details: { extras } });
        }
    }
}

export default async function loadCatalogue({
    container,
}: ExecArgs): Promise<void> {
    const photos = await readPhotos(container);
    await ensureTerms(container);
    const places = {
        categoryIds: await ensureCategories(container),
        tagIds: await ensureTags(container),
        termIds: await readTermIds(container),
    };
    await ensureCategoryPhotos(container, photos);
    await ensureDishes(container, places, photos);
    await ensureExtras(container);
}
