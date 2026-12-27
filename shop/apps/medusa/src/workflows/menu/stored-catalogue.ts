import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    ProductStatus,
} from '@medusajs/framework/utils';
import { Photo, type Rating } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
} from '@minomarkt/shared/values/catalogue';
import type { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { takeTurns, type Turn } from '~/lib/do-each';
import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoiceGroup } from '~/modules/choices/models/choice-group';
import type { Choice } from '~/modules/choices/models/choice';
import type { DishChoiceGroup } from '~/modules/choices/models/dish-choice-group';
import type { DishChoice } from '~/modules/choices/models/dish-choice';
import type { ChoicesService } from '~/modules/choices/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishDetails } from '~/modules/dish/models/dish-details';
import type { DishTerm } from '~/modules/dish/models/dish-term';
import type { DishService } from '~/modules/dish/service';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackageDetails } from '~/modules/packages/models/package-details';
import type { PackageItem } from '~/modules/packages/models/package-item';
import type { PackagesService } from '~/modules/packages/service';
import { readVatClasses } from '../catalogue/read-vat-classes.ts';
import {
    type PriceOfVariant,
    type PriceRow,
    readMedusaPrices,
} from '../catalogue/write-price-change.ts';
import { freePiecesAt, readFreePieces } from '../stock/stock-levels.ts';
import { isRunning } from './dish-price.ts';
import {
    readLastPrices,
    readLastVersions,
    readRatings,
} from './menu-history.ts';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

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
    metadata: z
        .object({ google_id: z.coerce.string().optional() })
        .nullish(),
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
    tags: manyOf(z.object({ id: z.string(), value: z.string() })),
    dish_terms: manyOf(WithId),
    variants: manyOf(z.object({ id: z.string(), sku: text })),
});
export type StoredProduct = z.infer<typeof StoredProduct>;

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

const ChoiceWithTerms = z.object({
    id: z.string(),
    dish_terms: manyOf(WithId),
});

export interface StoredCatalogue {
    readonly categories: readonly StoredCategory[];
    readonly choices: readonly InferTypeOf<typeof Choice>[];
    readonly choiceTermIds: ReadonlyMap<string, readonly string[]>;
    readonly details: readonly InferTypeOf<typeof DishDetails>[];
    readonly dishChoices: readonly InferTypeOf<typeof DishChoice>[];
    readonly dishes: readonly StoredProduct[];
    readonly dishGroups: readonly InferTypeOf<typeof DishChoiceGroup>[];
    readonly groups: readonly InferTypeOf<typeof ChoiceGroup>[];
    readonly packageDetails: readonly InferTypeOf<typeof PackageDetails>[];
    readonly packageItems: readonly InferTypeOf<typeof PackageItem>[];
    readonly packages: readonly StoredProduct[];
    readonly priceMoments: ReadonlyMap<string, Date>;
    readonly priceRows: ReadonlyMap<string, readonly PriceRow[]>;
    readonly prices: ReadonlyMap<string, PriceOfVariant>;
    readonly ratings: ReadonlyMap<string, Rating>;
    readonly stock: ReadonlyMap<string, number>;
    readonly terms: readonly InferTypeOf<typeof DishTerm>[];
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
    | 'priceMoments'
    | 'ratings'
    | 'vatClasses'
    | 'versionMoments'
>;

type SaleRows = Omit<StoredSale, 'priceRows' | 'prices' | 'stock'>;

function queryOf(scope: MedusaContainer) {
    return scope.resolve(ContainerRegistrationKeys.QUERY);
}

async function readProducts(
    scope: MedusaContainer,
    draftId: string | null,
    onlyIds: readonly string[] | null,
): Promise<StoredProduct[]> {
    const { data } = await queryOf(scope).graph({
        entity: 'product',
        fields: [
            'id',
            'title',
            'updated_at',
            'subtitle',
            'description',
            'handle',
            'weight',
            'metadata',
            'type.value',
            'images.id',
            'images.url',
            'images.rank',
            'images.metadata',
            'categories.id',
            'tags.id',
            'tags.value',
            'dish_terms.id',
            'variants.id',
            'variants.sku',
        ],
        filters: {
            ...(onlyIds !== null && { id: [...onlyIds] }),
            ...(draftId === null
                ? { status: ProductStatus.PUBLISHED }
                : {
                      $or: [
                          { status: ProductStatus.PUBLISHED },
                          { id: draftId },
                      ],
                  }),
        },
    });
    return z
        .array(StoredProduct)
        .parse(data)
        .filter(({ handle }) => !HIDDEN.includes(handle));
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
        entity: 'choice',
        fields: ['id', 'dish_terms.id'],
    });
    return new Map(
        z
            .array(ChoiceWithTerms)
            .parse(data)
            .map(({ dish_terms, id }) => [
                id,
                dish_terms.map((term) => term.id),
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
        .map(({ id, inventory_items: [item] }) => {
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
    now: Date,
): Promise<StoredCatalogue['priceRows']> {
    const inOffer = variantIds.filter((id) =>
        prices.get(id)?.offers.some((offer) => isRunning(offer, now)),
    );
    const rows =
        inOffer.length === 0
            ? []
            : await service.listPriceChanges({ variant_id: inOffer });
    return Map.groupBy(rows, ({ variant_id }) => variant_id);
}

export function variantOf(
    product: StoredProduct,
    dishChoices: StoredCatalogue['dishChoices'],
): StoredProduct['variants'][number] | undefined {
    const ofChoices = new Set(
        dishChoices.map(({ variant_id }) => variant_id),
    );
    return product.variants.find(({ id }) => !ofChoices.has(id));
}

function dishVariantIdsOf({
    dishChoices,
    dishes,
}: Pick<SaleRows, 'dishChoices' | 'dishes'>): string[] {
    return dishes.flatMap((dish) => variantOf(dish, dishChoices)?.id ?? []);
}

async function readSaleRows(
    scope: MedusaContainer,
    draftId: string | null,
    onlyIds: readonly string[] | null,
    turn: Turn,
): Promise<SaleRows> {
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
        turn(() => readProducts(scope, draftId, onlyIds)),
        turn(() =>
            choiceService.listChoices({}, { order: { position: 'ASC' } }),
        ),
        turn(() => readChoiceTermIds(scope)),
        turn(() => dishService.listDishDetails(ofProducts)),
        turn(() => choiceService.listDishChoices(ofProducts)),
        turn(() => choiceService.listDishChoiceGroups(ofProducts)),
        turn(() => choiceService.listChoiceGroups({})),
        turn(() =>
            dishService.listDishTerms(
                {},
                { order: { position: 'ASC', name: 'ASC' } },
            ),
        ),
    ]);
    const isPackage = ({ type }: StoredProduct): boolean =>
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
        groups: allGroups.filter(({ id }) => groupIds.has(id)),
        packages: products.filter(isPackage),
        terms,
    };
}

async function withPricesAndStock(
    scope: MedusaContainer,
    rows: SaleRows,
    now: Date,
    turn: Turn,
): Promise<StoredSale> {
    const { choices, dishChoices } = rows;
    const dishVariantIds = dishVariantIdsOf(rows);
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
        turn(() => readMedusaPrices(scope, pricedIds, now)),
        turn(() => readStock(scope, countedIds)),
    ]);
    const priceRows = await turn(() =>
        readRowsOfOffers(
            scope.resolve<DishService>(DISH_MODULE),
            dishVariantIds,
            prices,
            now,
        ),
    );
    return { ...rows, priceRows, prices, stock };
}

export async function readStoredSale(
    scope: MedusaContainer,
    now: Date,
    onlyIds: readonly string[] | null = null,
    turn: Turn = takeTurns(),
): Promise<StoredSale> {
    return withPricesAndStock(
        scope,
        await readSaleRows(scope, null, onlyIds, turn),
        now,
        turn,
    );
}

export async function readStoredPackages(
    scope: MedusaContainer,
    onlyIds: readonly string[] | null = null,
    turn: Turn = takeTurns(),
): Promise<StoredPackages> {
    const service = scope.resolve<PackagesService>(PACKAGES_MODULE);
    const [packageDetails, packageItems] = await Promise.all([
        turn(() =>
            service.listPackageDetails(
                onlyIds === null ? {} : { product_id: [...onlyIds] },
            ),
        ),
        turn(() =>
            service.listPackageItems(
                onlyIds === null ? {} : { package_id: [...onlyIds] },
                { order: { position: 'ASC' } },
            ),
        ),
    ]);
    return { packageDetails, packageItems };
}

export async function readStoredCatalogue(
    scope: MedusaContainer,
    draftId: string | null,
    now: Date,
    onlyIds: readonly string[] | null = null,
    turn: Turn = takeTurns(),
): Promise<StoredCatalogue> {
    const [
        rows,
        stored,
        categories,
        ratings,
        vatClasses,
        versionMoments,
    ] = await Promise.all([
        readSaleRows(scope, draftId, onlyIds, turn),
        readStoredPackages(scope, onlyIds, turn),
        turn(() => readCategories(scope)),
        turn(() => readRatings(scope, onlyIds)),
        turn(() => readVatClasses(scope, onlyIds)),
        turn(() => readLastVersions(scope, onlyIds)),
    ]);
    const [sale, priceMoments] = await Promise.all([
        withPricesAndStock(scope, rows, now, turn),
        turn(() => readLastPrices(scope, dishVariantIdsOf(rows), now)),
    ]);
    const packageIds = new Set(rows.packages.map(({ id }) => id));
    return {
        ...sale,
        categories,
        packageDetails: stored.packageDetails.filter(({ product_id }) =>
            packageIds.has(product_id),
        ),
        packageItems: stored.packageItems.filter(({ package_id }) =>
            packageIds.has(package_id),
        ),
        priceMoments,
        ratings,
        vatClasses,
        versionMoments,
    };
}
