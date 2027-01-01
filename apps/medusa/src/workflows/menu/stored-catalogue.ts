import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
    toHandle,
} from '@medusajs/framework/utils';
import { Photo, type Rating } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import type { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { Choice } from '~/modules/choices/models/choice';
import type { ChoiceGroup } from '~/modules/choices/models/choice-group';
import type { DishChoice } from '~/modules/choices/models/dish-choice';
import type { DishChoiceGroup } from '~/modules/choices/models/dish-choice-group';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishDetails } from '~/modules/dish/models/dish-details';
import type { DishTerm } from '~/modules/dish/models/dish-term';
import type { DishService } from '~/modules/dish/service';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackageDetails } from '~/modules/packages/models/package-details';
import type { PackageItem } from '~/modules/packages/models/package-item';
import type { PackagesService } from '~/modules/packages/service';
import { readVatClasses } from '~/workflows/catalogue/read-vat-classes';
import {
    type PriceOfVariant,
    type PriceRow,
    readMedusaPrices,
} from '~/workflows/catalogue/write-price-change';
import { freePiecesAt, readFreePieces } from '~/workflows/stock/stock-levels';

import { type TextFacts, textFactsOf } from './dish-text';
import { readLastVersions, readRatings } from './menu-history';
import { readTitleLanguages, type TitleLanguages } from './title-languages';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);
const SIZES = 'formaat';

const text = z.string().nullable();

const manyOf = <Row extends z.ZodType>(row: Row) =>
    z
        .array(row.nullable())
        .nullish()
        .transform((rows) => (rows ?? []).filter((one) => one !== null));

const WithId = z.object({ id: z.string() });

export const PhotoFacts = z.object({
    alternativeText: Photo.shape.alternativeText.catch(''),
    focus: Photo.shape.focus.catch(undefined),
    height: Photo.shape.height.catch(undefined),
    width: Photo.shape.width.catch(undefined),
});
export type PhotoFacts = z.infer<typeof PhotoFacts>;

const StoredProduct = z.object({
    id: z.string(),
    title: z.string(),
    updated_at: z.coerce.date(),
    subtitle: text,
    description: text,
    handle: z.string(),
    weight: z.coerce.number().nullable(),
    metadata: z.object({ google_id: z.coerce.string().optional() }).nullish(),
    type: z.object({ value: z.string() }).nullish(),
    images: manyOf(
        z.object({
            id: z.string(),
            url: z.string(),
            rank: z.number(),
            metadata: z
                .object({
                    ...PhotoFacts.shape,
                    photo_id: z.coerce.string().optional(),
                })
                .nullish(),
        }),
    ),
    categories: manyOf(WithId),
    tags: manyOf(
        z
            .object({ id: z.string(), value: z.string() })
            .transform((tag) => ({ ...tag, address: toHandle(tag.value) })),
    ),
    dish_terms: manyOf(WithId),
    variants: manyOf(z.object({ id: z.string(), sku: text })),
});
export type StoredProduct = z.infer<typeof StoredProduct>;

const StoredProducts = z.object({ rows: z.array(StoredProduct) });

const PRODUCTS = `
    select "product"."id", "product"."title", "product"."updated_at",
        "product"."subtitle", "product"."description", "product"."handle",
        "product"."weight", "product"."metadata",
        (
            select jsonb_build_object('value', "type"."value")
            from "product_type" as "type"
            where "type"."id" = "product"."type_id"
                and "type"."deleted_at" is null
        ) as "type",
        (
            select jsonb_agg(jsonb_build_object(
                'id', "image"."id",
                'url', "image"."url",
                'rank', "image"."rank",
                'metadata', "image"."metadata"
            ) order by "image"."rank", "image"."id")
            from "image"
            where "image"."product_id" = "product"."id"
                and "image"."deleted_at" is null
        ) as "images",
        (
            select jsonb_agg(
                jsonb_build_object('id', "link"."product_category_id")
            )
            from "product_category_product" as "link"
            where "link"."product_id" = "product"."id"
        ) as "categories",
        (
            select jsonb_agg(
                jsonb_build_object('id', "tag"."id", 'value', "tag"."value")
                order by "tag"."id"
            )
            from "product_tags" as "link"
            join "product_tag" as "tag" on "tag"."id" = "link"."product_tag_id"
            where "link"."product_id" = "product"."id"
                and "tag"."deleted_at" is null
        ) as "tags",
        (
            select jsonb_agg(jsonb_build_object('id', "link"."dish_term_id"))
            from "product_product_dish_dish_term" as "link"
            where "link"."product_id" = "product"."id"
                and "link"."deleted_at" is null
        ) as "dish_terms",
        (
            select jsonb_agg(
                jsonb_build_object('id', "variant"."id", 'sku', "variant"."sku")
                order by "variant"."id"
            )
            from "product_variant" as "variant"
            where "variant"."product_id" = "product"."id"
                and "variant"."deleted_at" is null
        ) as "variants"
    from "product"
    where "product"."deleted_at" is null
        and ("product"."status" = :published or "product"."id" = :draftId)
        and (:onlyIds::text[] is null or "product"."id" = any(:onlyIds))
    order by "product"."id"`;

const ProductNow = StoredProduct.pick({
    id: true,
    handle: true,
    type: true,
    dish_terms: true,
}).extend({ variants: manyOf(WithId) });
export type ProductNow = z.infer<typeof ProductNow>;

const StoredCategory = z.object({
    id: z.string(),
    name: z.string(),
    updated_at: z.coerce.date(),
    description: text,
    handle: z.string(),
    rank: z.number(),
    parent_category_id: z.string().nullable(),
    metadata: z
        .object({
            hidden_places: z.array(z.enum(CategoryPlace)).nullish(),
            home_name: z.string().nullish(),
            home_name_of: z.string().nullish(),
            home_position: z.int().nullish(),
            kind: z.enum(CategoryKind).nullish(),
            photo_address: z.string().nullish(),
            photo_id: z.coerce.string().nullish(),
            search_description: z.string().nullish(),
            search_title: z.string().nullish(),
        })
        .nullish(),
});
export type StoredCategory = z.infer<typeof StoredCategory>;

const StoredVariant = z.object({
    id: z.string(),
    allow_backorder: z.boolean(),
    inventory_items: manyOf(
        z.object({
            inventory_item_id: z.string(),
            inventory: z
                .object({
                    location_levels: manyOf(
                        z.object({ location_id: z.string() }),
                    ),
                })
                .nullish(),
        }),
    ),
});

const TermsOfChoices = z.array(
    z.object({ choice_id: z.string(), dish_term_id: z.string() }),
);

export type StoredGroup = InferTypeOf<typeof ChoiceGroup> & {
    readonly is_size: boolean;
};

export type StoredDish = StoredProduct & TextFacts;

export interface StoredCatalogue {
    readonly categories: readonly StoredCategory[];
    readonly choices: readonly InferTypeOf<typeof Choice>[];
    readonly choiceTermIds: ReadonlyMap<string, readonly string[]>;
    readonly details: readonly InferTypeOf<typeof DishDetails>[];
    readonly dishChoices: readonly InferTypeOf<typeof DishChoice>[];
    readonly dishes: readonly StoredDish[];
    readonly dishGroups: readonly InferTypeOf<typeof DishChoiceGroup>[];
    readonly dutchNames?: ReadonlyMap<string, string>;
    readonly groups: readonly StoredGroup[];
    readonly ownAddresses?: ReadonlyMap<string, string>;
    readonly packageDetails: readonly InferTypeOf<typeof PackageDetails>[];
    readonly packageItems: readonly InferTypeOf<typeof PackageItem>[];
    readonly packages: readonly StoredProduct[];
    readonly priceRows: ReadonlyMap<string, readonly PriceRow[]>;
    readonly prices: ReadonlyMap<string, PriceOfVariant>;
    readonly ratings: ReadonlyMap<string, Rating>;
    readonly stock: ReadonlyMap<string, number>;
    readonly terms: readonly InferTypeOf<typeof DishTerm>[];
    readonly titleLanguages: TitleLanguages;
    readonly vatClasses: ReadonlyMap<string, VatClass>;
    readonly versionMoments: ReadonlyMap<string, Date>;
}

export type StoredPackages = Pick<
    StoredCatalogue,
    'packageDetails' | 'packageItems'
>;

export type StoredSale = Omit<
    StoredCatalogue,
    | keyof StoredPackages
    | 'categories'
    | 'ratings'
    | 'titleLanguages'
    | 'vatClasses'
    | 'versionMoments'
>;

export interface StoredNow<
    Dish extends ProductNow = ProductNow,
    Product extends ProductNow = ProductNow,
> extends Omit<StoredSale, 'dishes' | 'packages'> {
    readonly dishes: readonly Dish[];
    readonly packages: readonly Product[];
}

type RowsOf<Now> = Omit<Now, 'priceRows' | 'prices' | 'stock'>;

interface ColumnsOfRows {
    readonly choices?: Parameters<ChoicesService['listChoices']>[1];
    readonly details?: Parameters<DishService['listDishDetails']>[1];
    readonly dishChoices?: Parameters<ChoicesService['listDishChoices']>[1];
    readonly dishGroups?: Parameters<ChoicesService['listDishChoiceGroups']>[1];
    readonly groups?: Parameters<ChoicesService['listChoiceGroups']>[1];
    readonly terms?: Parameters<DishService['listDishTerms']>[1];
}

const EVERY_COLUMN: ColumnsOfRows = {};

const COLUMNS_OF_NOW: ColumnsOfRows = {
    choices: {
        select: [
            'id',
            'available',
            'group_id',
            'off_until',
            'position',
            'preselected',
            'variant_id',
        ],
    },
    details: {
        select: [
            'id',
            'available',
            'off_until',
            'order_until',
            'preorder_day',
            'product_id',
        ],
    },
    dishChoices: {
        select: [
            'id',
            'available',
            'choice_id',
            'off_until',
            'price_cents',
            'product_id',
            'variant_id',
        ],
    },
    dishGroups: { select: ['id', 'group_id', 'position', 'product_id'] },
    groups: {
        select: [
            'id',
            'kind',
            'maximum',
            'minimum',
            'required',
            'shown_when_choice_ids',
            'shown_when_group_id',
            'title',
        ],
    },
    terms: { select: ['id', 'kind'] },
};

function queryOf(scope: MedusaContainer) {
    return scope.resolve(ContainerRegistrationKeys.QUERY);
}

function isShown({ handle }: ProductNow): boolean {
    return !HIDDEN.includes(handle);
}

async function readProducts(
    scope: MedusaContainer,
    draftId: string | null,
    onlyIds: readonly string[] | null,
): Promise<StoredProduct[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(PRODUCTS, {
            draftId,
            onlyIds: onlyIds && [...onlyIds],
            published: ProductStatus.PUBLISHED,
        });
    return StoredProducts.parse(found).rows.filter(isShown);
}

async function readProductsNow(scope: MedusaContainer): Promise<ProductNow[]> {
    const { data } = await queryOf(scope).graph({
        entity: 'product',
        fields: ['id', 'handle', 'type.value', 'dish_terms.id', 'variants.id'],
        filters: { status: ProductStatus.PUBLISHED },
    });
    return z.array(ProductNow).parse(data).filter(isShown);
}

export async function readCategories(
    scope: MedusaContainer,
): Promise<StoredCategory[]> {
    const { data } = await queryOf(scope).graph({
        entity: 'product_category',
        fields: [
            'id',
            'name',
            'updated_at',
            'description',
            'handle',
            'rank',
            'parent_category_id',
            'metadata',
        ],
        filters: { is_active: true, is_internal: false },
    });
    return z
        .array(StoredCategory)
        .parse(data)
        .toSorted((one, other) => one.rank - other.rank);
}

async function readChoiceTermIds(
    scope: MedusaContainer,
): Promise<ReadonlyMap<string, readonly string[]>> {
    const { data } = await queryOf(scope).graph({
        entity: 'choice_dish_term',
        fields: ['choice_id', 'dish_term_id'],
    });
    const links = Map.groupBy(
        TermsOfChoices.parse(data),
        ({ choice_id }) => choice_id,
    );
    return new Map(
        [...links].map(([id, rows]) => [
            id,
            rows.map(({ dish_term_id }) => dish_term_id),
        ]),
    );
}

async function readStock(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<ReadonlyMap<string, number>> {
    const { data } = await queryOf(scope).graph({
        entity: 'product_variant',
        fields: [
            'id',
            'allow_backorder',
            'inventory_items.inventory_item_id',
            'inventory_items.inventory.location_levels.location_id',
        ],
        filters: { id: [...variantIds], manage_inventory: true },
    });
    const counted = z
        .array(StoredVariant)
        .parse(data)
        .filter(({ allow_backorder }) => !allow_backorder)
        .map(({ id, inventory_items: items }) => {
            const [item] = items;
            const [level] = item?.inventory?.location_levels ?? [];
            return {
                id,
                place:
                    item && level
                        ? {
                              itemId: item.inventory_item_id,
                              locationId: level.location_id,
                          }
                        : null,
            };
        });
    const free = await readFreePieces(
        scope,
        counted.flatMap(({ place }) => place ?? []),
    );
    return new Map(
        counted.map(({ id, place }) => [
            id,
            place ? Math.max(0, freePiecesAt(free, place)) : 0,
        ]),
    );
}

async function readRowsOfOffers(
    service: DishService,
    variantIds: readonly string[],
    prices: StoredCatalogue['prices'],
): Promise<StoredCatalogue['priceRows']> {
    const inOffer = variantIds.filter((id) => prices.get(id)?.offers.length);
    const rows =
        inOffer.length === 0
            ? []
            : await service.listPriceChanges({ variant_id: inOffer });
    return Map.groupBy(rows, ({ variant_id }) => variant_id);
}

export function variantOf<Variant extends ProductNow['variants'][number]>(
    product: { readonly variants: readonly Variant[] },
    dishChoices: StoredCatalogue['dishChoices'],
): Variant | undefined {
    const ofChoices = new Set(dishChoices.map(({ variant_id }) => variant_id));
    return product.variants.find(({ id }) => !ofChoices.has(id));
}

function ingredientNames(
    { dish_terms }: StoredProduct,
    terms: StoredCatalogue['terms'],
): string[] {
    const own = new Set(dish_terms.map(({ id }) => id));
    return terms
        .filter(({ id, kind }) => kind === TermKind.Ingredient && own.has(id))
        .map(({ name }) => name);
}

async function readSaleRows<Product extends ProductNow>(
    scope: MedusaContainer,
    reading: Promise<Product[]>,
    onlyIds: readonly string[] | null,
    columns: ColumnsOfRows,
): Promise<RowsOf<StoredNow<Product, Product>>> {
    const dishService = scope.resolve<DishService>(DISH_MODULE);
    const choiceService = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const ofProducts = onlyIds === null ? {} : { product_id: [...onlyIds] };
    const [
        products,
        allChoices,
        choiceTermIds,
        allDetails,
        allDishChoices,
        allDishGroups,
        allGroups,
        terms,
    ] = await Promise.all([
        reading,
        choiceService.listChoices(
            {},
            { ...columns.choices, order: { position: 'ASC' } },
        ),
        readChoiceTermIds(scope),
        dishService.listDishDetails(ofProducts, columns.details),
        choiceService.listDishChoices(ofProducts, columns.dishChoices),
        choiceService.listDishChoiceGroups(ofProducts, columns.dishGroups),
        choiceService.listChoiceGroups({}, columns.groups),
        dishService.listDishTerms(
            {},
            { ...columns.terms, order: { position: 'ASC', name: 'ASC' } },
        ),
    ]);
    const isPackage = ({ type }: ProductNow): boolean =>
        type?.value === PACKAGE_TYPE;
    const dishes = products.filter((product) => !isPackage(product));
    const dishIds = new Set(dishes.map(({ id }) => id));
    const ofDish = ({ product_id }: { readonly product_id: string }) =>
        dishIds.has(product_id);
    const dishGroups = allDishGroups.filter(ofDish);
    const groupIds = new Set(dishGroups.map(({ group_id }) => group_id));
    return {
        choices:
            onlyIds === null
                ? allChoices
                : allChoices.filter(({ group_id }) => groupIds.has(group_id)),
        choiceTermIds,
        details: allDetails.filter(ofDish),
        dishChoices: allDishChoices.filter(ofDish),
        dishes,
        dishGroups,
        groups: allGroups
            .filter(({ id }) => groupIds.has(id))
            .map((group) => ({
                ...group,
                is_size: group.title.trim().toLowerCase() === SIZES,
            })),
        packages: products.filter(isPackage),
        terms,
    };
}

async function withPricesAndStock<Rows extends RowsOf<StoredNow>>(
    scope: MedusaContainer,
    rows: Rows,
    now: Date,
): Promise<Pick<StoredSale, 'priceRows' | 'prices' | 'stock'> & Rows> {
    const { choices, dishChoices, dishes } = rows;
    const dishVariantIds = dishes.flatMap(
        (dish) => variantOf(dish, dishChoices)?.id ?? [],
    );
    const pricedIds = [
        ...new Set([
            ...dishVariantIds,
            ...choices.map(({ variant_id }) => variant_id),
        ]),
    ];
    const countedIds = [
        ...new Set([
            ...pricedIds,
            ...dishChoices.flatMap(({ variant_id }) => variant_id ?? []),
        ]),
    ];
    const [prices, stock] = await Promise.all([
        readMedusaPrices(scope, pricedIds, now),
        readStock(scope, countedIds),
    ]);
    const priceRows = await readRowsOfOffers(
        scope.resolve<DishService>(DISH_MODULE),
        dishVariantIds,
        prices,
    );
    return { ...rows, priceRows, prices, stock };
}

async function readSale(
    scope: MedusaContainer,
    draftId: string | null,
    onlyIds: readonly string[] | null,
    now: Date,
): Promise<StoredSale> {
    const rows = await readSaleRows(
        scope,
        readProducts(scope, draftId, onlyIds),
        onlyIds,
        EVERY_COLUMN,
    );
    const dishes = rows.dishes.map((product): StoredDish => ({
        ...product,
        ...textFactsOf({
            description: product.description ?? '',
            ingredients: ingredientNames(product, rows.terms),
            name: product.title,
            shortText: product.subtitle ?? '',
        }),
    }));
    return withPricesAndStock(scope, { ...rows, dishes }, now);
}

export async function readStoredNow(
    scope: MedusaContainer,
    now: Date,
): Promise<StoredNow> {
    return withPricesAndStock(
        scope,
        await readSaleRows(scope, readProductsNow(scope), null, COLUMNS_OF_NOW),
        now,
    );
}

export function readStoredSale(
    scope: MedusaContainer,
    now: Date,
    onlyIds: readonly string[] | null = null,
    draftId: string | null = null,
): Promise<StoredSale> {
    return readSale(scope, draftId, onlyIds, now);
}

export async function readStoredPackages(
    scope: MedusaContainer,
    onlyIds: readonly string[] | null = null,
): Promise<StoredPackages> {
    const service = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [packageDetails, packageItems] = await Promise.all([
        service.listPackageDetails(
            onlyIds === null ? {} : { product_id: [...onlyIds] },
        ),
        service.listPackageItems(
            onlyIds === null ? {} : { package_id: [...onlyIds] },
            { order: { position: 'ASC' } },
        ),
    ]);
    return { packageDetails, packageItems };
}

export async function readStoredCatalogue(
    scope: MedusaContainer,
    draftId: string | null,
    now: Date,
    onlyIds: readonly string[] | null = null,
): Promise<StoredCatalogue> {
    const [
        sale,
        stored,
        categories,
        ratings,
        titleLanguages,
        vatClasses,
        versionMoments,
    ] = await Promise.all([
        readSale(scope, draftId, onlyIds, now),
        readStoredPackages(scope, onlyIds),
        readCategories(scope),
        readRatings(scope, onlyIds),
        readTitleLanguages(scope),
        readVatClasses(scope, onlyIds),
        readLastVersions(scope, onlyIds),
    ]);
    const packageIds = new Set(sale.packages.map(({ id }) => id));
    return {
        ...sale,
        categories,
        packageDetails: stored.packageDetails.filter(({ product_id }) =>
            packageIds.has(product_id),
        ),
        packageItems: stored.packageItems.filter(({ package_id }) =>
            packageIds.has(package_id),
        ),
        ratings,
        titleLanguages,
        vatClasses,
        versionMoments,
    };
}
