import type { MedusaContainer } from '@medusajs/framework/types';
import { toHandle } from '@medusajs/framework/utils';
import { packageSaving } from '@minomarkt/money';
import { choicePriceCents } from '@minomarkt/shared/choices/check-choices';
import type {
    Category,
    Dish,
    Menu,
    Package,
    PackagePrice,
    Photo,
} from '@minomarkt/shared/shapes/catalogue';
import type {
    Choice,
    ChoiceGroup,
    Term,
} from '@minomarkt/shared/shapes/choices';
import {
    DishLabel,
    DishUnit,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';

import { textOrNull } from '~/lib/text-or-null';

import {
    lacksRequiredAnswer,
    orderGroups,
    priceDependsOnChoice,
    withStartAnswer,
} from './dish-choices.ts';
import { offerNow } from './dish-price.ts';
import { availabilityOf, isOrderable, preorderOf } from './dish-state.ts';
import { lastOf, momentsOf } from './last-change.ts';
import {
    type PhotoFacts,
    readStoredCatalogue,
    type StoredCatalogue,
    type StoredCategory,
    type StoredPackages,
    type StoredProduct,
    type StoredSale,
    variantOf,
} from './stored-catalogue.ts';

const VEGETARIAN_DIET = 'vegetarisch';
const SPICY_TAG = 'pittig';
const MOST_BEST_SOLD = 4;

type StoredGroup = StoredSale['groups'][number];
type StoredItem = StoredPackages['packageItems'][number];

export type SaleDish = Omit<
    Dish,
    'categoryIds' | 'rating' | 'updatedAt' | 'vatClass'
>;

export type CardDish = SaleDish & Pick<Dish, 'categoryIds' | 'rating'>;

export type SalePackage = Omit<Package, 'updatedAt'>;

interface TextOfDish {
    readonly ingredients: readonly string[];
    readonly name: string;
    readonly shortText: string;
}

interface Placed {
    readonly googleId: string;
    readonly position: number;
}

export function dishText({ ingredients, name, shortText }: TextOfDish): string {
    const text = shortText.trim();
    if (text !== '') {
        return text;
    }
    const wholeName = name.toLowerCase();
    const isInName = ingredients.every((ingredient) =>
        wholeName.includes(ingredient.toLowerCase()),
    );
    return isInName ? '' : ingredients.join(', ');
}

function inOrder(one: Placed, other: Placed): number {
    return (
        one.position - other.position ||
        one.googleId.localeCompare(other.googleId, 'en', {
            numeric: true,
        })
    );
}

export function toTerm(term: StoredSale['terms'][number]): Term {
    return {
        id: term.id,
        kind: term.kind,
        name: term.name,
        address: term.address,
        text: term.description ?? '',
        position: term.position,
    };
}

function toPhoto(
    id: string,
    address: string,
    { alternativeText, focus, height, width }: Partial<PhotoFacts> = {},
): Photo {
    return {
        id,
        address,
        alternativeText: alternativeText ?? '',
        focus,
        height,
        width,
    };
}

function photosOf({ images }: StoredProduct): Photo[] {
    return images
        .toSorted((one, other) => one.rank - other.rank)
        .map(({ id, metadata, url }) =>
            toPhoto(metadata?.photo_id ?? id, url, metadata ?? {}),
        );
}

function toChoices(
    dishId: string,
    group: StoredGroup,
    stored: StoredSale,
    terms: readonly Term[],
): Choice[] {
    return stored.choices
        .filter(({ group_id }) => group_id === group.id)
        .map((choice) => {
            const own = stored.dishChoices.find(
                ({ choice_id, product_id }) =>
                    choice_id === choice.id && product_id === dishId,
            );
            const ownPrice = own?.price_cents ?? null;
            const groupPrice = stored.prices.get(choice.variant_id);
            const isPriced = ownPrice !== null || groupPrice !== undefined;
            const stock =
                stored.stock.get(own?.variant_id ?? choice.variant_id) ?? null;
            const termIds = stored.choiceTermIds.get(choice.id) ?? [];
            const linked = terms.filter(({ id }) => termIds.includes(id));
            return {
                id: choice.id,
                label: own?.label ?? choice.label,
                text: choice.short_text ?? '',
                priceCents: choicePriceCents(
                    groupPrice?.priceCents ?? 0,
                    ownPrice,
                ),
                startAnswer: choice.preselected,
                available:
                    isPriced &&
                    stock !== 0 &&
                    (own?.available ?? choice.available),
                stock,
                allergens: linked.filter(
                    ({ kind }) => kind === TermKind.Allergen,
                ),
                ingredientId:
                    linked.find(({ kind }) => kind === TermKind.Ingredient)
                        ?.id ?? null,
                position: choice.position,
            };
        });
}

function shownWhenOf(group: StoredGroup): ChoiceGroup['shownWhen'] {
    const groupId = group.shown_when_group_id;
    const choiceIds = group.shown_when_choice_ids;
    return groupId === null || choiceIds.length === 0
        ? null
        : { groupId, choiceIds };
}

function groupsOf(
    dishId: string,
    stored: StoredSale,
    terms: readonly Term[],
    ingredientIds: ReadonlySet<string>,
): ChoiceGroup[] {
    const groups = stored.dishGroups
        .filter(({ product_id }) => product_id === dishId)
        .flatMap(({ group_id, position }): ChoiceGroup[] => {
            const group = stored.groups.find(({ id }) => id === group_id);
            const choices = group
                ? toChoices(dishId, group, stored, terms)
                : [];
            return group && choices.length > 0
                ? [
                      {
                          id: group.id,
                          title: group.title,
                          helpText: group.help_text ?? '',
                          kind: group.kind,
                          required: group.required,
                          minimum: group.minimum,
                          maximum: group.maximum,
                          shownWhen: shownWhenOf(group),
                          choices,
                          position,
                      },
                  ]
                : [];
        });
    return orderGroups(groups).map((group) =>
        withStartAnswer(group, ingredientIds),
    );
}

function choiceMoments(dishId: string, stored: StoredSale): Date[] {
    const links = stored.dishGroups.filter(
        ({ product_id }) => product_id === dishId,
    );
    const groupIds = new Set(links.map(({ group_id }) => group_id));
    return momentsOf([
        ...links,
        ...stored.groups.filter(({ id }) => groupIds.has(id)),
        ...stored.choices.filter(({ group_id }) => groupIds.has(group_id)),
        ...stored.dishChoices.filter(({ product_id }) => product_id === dishId),
    ]);
}

function knownMoments(...moments: readonly (Date | undefined)[]): Date[] {
    return moments.filter((moment) => moment !== undefined);
}

function relatedButtonOf(
    details: StoredSale['details'][number] | undefined,
): Dish['relatedButton'] {
    return details?.related_button && details.related_address
        ? {
              text: details.related_button,
              address: details.related_address,
              opensNewTab: details.related_new_tab,
          }
        : null;
}

function toSaleDish(
    product: StoredProduct,
    stored: StoredSale,
    allTerms: readonly Term[],
    now: Date,
): SaleDish {
    const details = stored.details.find(
        ({ product_id }) => product_id === product.id,
    );
    const termIds = new Set(product.dish_terms.map(({ id }) => id));
    const terms = allTerms.filter(({ id }) => termIds.has(id));
    const ingredients = terms.filter(
        ({ kind }) => kind === TermKind.Ingredient,
    );
    const choiceGroups = groupsOf(
        product.id,
        stored,
        allTerms,
        new Set(ingredients.map(({ id }) => id)),
    );
    const variant = variantOf(product, stored.dishChoices);
    const price = stored.prices.get(variant?.id ?? '');
    const priceCents = price?.priceCents ?? null;
    const stock = stored.stock.get(variant?.id ?? '') ?? null;
    const preorder = preorderOf(
        details?.preorder_day ?? null,
        details?.order_until ?? null,
    );
    const photos = photosOf(product);
    const tags = product.tags.map(({ id, value }) => ({
        id,
        name: value,
        address: toHandle(value),
    }));
    const isVegetarian = terms.some(
        ({ address, kind }) =>
            kind === TermKind.Diet && address === VEGETARIAN_DIET,
    );
    const isSpicy = tags.some(({ address }) => address === SPICY_TAG);
    return {
        id: product.id,
        googleId: product.metadata?.google_id ?? product.id,
        address: product.handle,
        name: product.title,
        text: dishText({
            ingredients: ingredients.map(({ name }) => name),
            name: product.title,
            shortText: product.subtitle ?? '',
        }),
        photo: photos[0] ?? null,
        priceCents,
        priceFrom: priceDependsOnChoice(choiceGroups),
        offer: price
            ? offerNow(
                  price,
                  stored.priceRows.get(variant?.id ?? '') ?? [],
                  now,
              )
            : null,
        unit: details?.unit ?? DishUnit.Piece,
        depositCents: details?.deposit_cents ?? 0,
        labels: [
            ...(isVegetarian ? [DishLabel.Vegetarian] : []),
            ...(isSpicy ? [DishLabel.Spicy] : []),
        ],
        terms,
        allergensChecked: (details?.allergens_checked_at ?? null) !== null,
        availability: availabilityOf(
            {
                isOff:
                    details?.available === false ||
                    stock === 0 ||
                    lacksRequiredAnswer(choiceGroups),
                preorder,
                priceCents,
            },
            now,
        ),
        preorder,
        hasChoices: choiceGroups.length > 0,
        onePerOrder: details?.one_per_order ?? false,
        hiddenFromList: details?.hidden ?? false,
        position: details?.position ?? 0,
        description: product.description ?? '',
        usage: details?.usage_text ?? '',
        photos,
        tags,
        choiceGroups,
        productNumber: variant?.sku ?? null,
        weightGrams:
            product.weight === null ? null : Math.round(product.weight),
        stock,
        packaged: details?.packaged ?? null,
        relatedTitle: details?.related_title ?? '',
        relatedText: details?.related_text ?? '',
        relatedButton: relatedButtonOf(details),
        extraDishIds: details?.extras ?? [],
        salesRank: details?.sales_rank ?? null,
        searchTitle: details?.search_title ?? '',
        searchDescription: details?.search_description ?? '',
    };
}

function categoryIdsOf(
    { categories: own }: StoredProduct,
    categories: StoredCatalogue['categories'],
): string[] {
    return categories
        .filter(({ id }) => own.some((category) => category.id === id))
        .map(({ id }) => id);
}

function toDish(
    product: StoredProduct,
    stored: StoredCatalogue,
    allTerms: readonly Term[],
    now: Date,
): Dish {
    const termIds = new Set(product.dish_terms.map(({ id }) => id));
    const variant = variantOf(product, stored.dishChoices);
    return {
        ...toSaleDish(product, stored, allTerms, now),
        categoryIds: categoryIdsOf(product, stored.categories),
        rating: stored.ratings.get(product.id) ?? null,
        vatClass: stored.vatClasses.get(product.id) ?? null,
        updatedAt: lastOf(product.updated_at, [
            ...knownMoments(
                stored.versionMoments.get(product.id),
                stored.priceMoments.get(variant?.id ?? ''),
            ),
            ...momentsOf(stored.terms.filter(({ id }) => termIds.has(id))),
            ...choiceMoments(product.id, stored),
        ]),
    };
}

export function toPackagePrice(rule: PriceRule, value: number): PackagePrice {
    switch (rule) {
        case PriceRule.Sum: {
            return { rule };
        }
        case PriceRule.Percent: {
            return { rule, percentHundredths: value };
        }
        case PriceRule.FixedDiscount: {
            return { rule, discountCents: value };
        }
        case PriceRule.FixedPrice: {
            return { rule, priceCents: value };
        }
    }
}

function dishesCentsOf(
    items: readonly StoredItem[],
    dishes: ReadonlyMap<string, SaleDish>,
): number | null {
    const prices = items.map(({ amount, product_id }) => {
        const dish = dishes.get(product_id);
        const priceCents = dish?.offer?.priceCents ?? dish?.priceCents;
        return priceCents === undefined || priceCents === null
            ? null
            : priceCents * amount;
    });
    return items.length === 0
        ? null
        : prices.reduce<number | null>(
              (sum, cents) =>
                  sum === null || cents === null ? null : sum + cents,
              0,
          );
}

function unavailableDishes(
    items: readonly StoredItem[],
    dishes: ReadonlyMap<string, SaleDish>,
): string[] {
    const pieces = new Map<string, number>();
    for (const { amount, product_id } of items) {
        pieces.set(product_id, (pieces.get(product_id) ?? 0) + amount);
    }
    return [...pieces]
        .filter(([dishId, needed]) => {
            const dish = dishes.get(dishId);
            return (
                dish === undefined ||
                !isOrderable(dish) ||
                (dish.stock !== null && dish.stock < needed)
            );
        })
        .map(([dishId]) => dishId);
}

function itemsOf(
    product: StoredProduct,
    { packageItems }: StoredPackages,
): StoredItem[] {
    return packageItems.filter(({ package_id }) => package_id === product.id);
}

function toSalePackage(
    product: StoredProduct,
    stored: StoredPackages,
    dishes: ReadonlyMap<string, SaleDish>,
): SalePackage {
    const details = stored.packageDetails.find(
        ({ product_id }) => product_id === product.id,
    );
    const items = itemsOf(product, stored);
    const price = toPackagePrice(
        details?.price_rule ?? PriceRule.Sum,
        details?.value ?? 0,
    );
    const dishesCents = dishesCentsOf(items, dishes);
    const savingCents =
        dishesCents === null ? 0 : packageSaving(dishesCents, price);
    const unavailableDishIds = unavailableDishes(items, dishes);
    const square = details?.square_photo ?? null;
    return {
        id: product.id,
        googleId: product.metadata?.google_id ?? product.id,
        address: product.handle,
        name: product.title,
        subtitle: details?.subtitle ?? '',
        description: product.description ?? '',
        photo: photosOf(product)[0] ?? null,
        squarePhoto: square ? toPhoto(square.photo_id, square.address) : null,
        items: items.map(({ amount, id, position, product_id }) => ({
            id,
            dishId: product_id,
            pieces: amount,
            position,
        })),
        price,
        priceCents: dishesCents === null ? null : dishesCents - savingCents,
        dishesCents,
        savingCents,
        available: items.length > 0 && unavailableDishIds.length === 0,
        unavailableDishIds,
        position: details?.position ?? 0,
        salesRank: details?.sales_rank ?? null,
        searchTitle: details?.search_title ?? '',
        searchDescription: details?.search_description ?? '',
    };
}

function toPackage(
    product: StoredProduct,
    stored: StoredCatalogue,
    dishes: ReadonlyMap<string, Dish>,
): Package {
    const items = itemsOf(product, stored);
    return {
        ...toSalePackage(product, stored, dishes),
        updatedAt: lastOf(product.updated_at, [
            ...knownMoments(stored.versionMoments.get(product.id)),
            ...momentsOf(items),
            ...items.flatMap(
                ({ product_id }) => dishes.get(product_id)?.updatedAt ?? [],
            ),
        ]),
    };
}

function bestSoldIn(categoryId: string, dishes: readonly Dish[]): string[] {
    const rankOf = ({ salesRank }: Dish): number =>
        salesRank ?? Number.MAX_SAFE_INTEGER;
    return dishes
        .filter(
            (dish) =>
                dish.categoryIds.includes(categoryId) &&
                !dish.hiddenFromList &&
                isOrderable(dish),
        )
        .toSorted((one, other) => rankOf(one) - rankOf(other))
        .slice(0, MOST_BEST_SOLD)
        .map(({ id }) => id);
}

function toCategory(
    {
        description,
        handle,
        id,
        metadata,
        name,
        parent_category_id,
        rank,
        updated_at,
    }: StoredCategory,
    dishes: readonly Dish[],
): Category {
    const photoId = metadata?.photo_id;
    const photoAddress = metadata?.photo_address;
    return {
        id,
        parentId: parent_category_id,
        address: handle,
        name,
        shortName: textOrNull(metadata?.home_name) ?? name,
        kind: metadata?.kind ?? null,
        text: description ?? '',
        photo: photoId && photoAddress ? toPhoto(photoId, photoAddress) : null,
        position: rank,
        homePosition: metadata?.home_position ?? null,
        hiddenPlaces: metadata?.hidden_places ?? [],
        bestSoldDishIds: bestSoldIn(id, dishes),
        searchTitle: metadata?.search_title ?? '',
        searchDescription: metadata?.search_description ?? '',
        updatedAt: lastOf(
            updated_at,
            dishes
                .filter(({ categoryIds }) => categoryIds.includes(id))
                .map(({ updatedAt }) => updatedAt),
        ),
    };
}

export function assembleSale(stored: StoredSale, now: Date): SaleDish[] {
    const terms = stored.terms.map(toTerm);
    return stored.dishes
        .map((product) => toSaleDish(product, stored, terms, now))
        .toSorted(inOrder);
}

export function assembleCards(
    dishes: readonly SaleDish[],
    stored: Pick<StoredCatalogue, 'categories' | 'dishes' | 'ratings'>,
): CardDish[] {
    const products = new Map(
        stored.dishes.map((product) => [product.id, product]),
    );
    return dishes.map((dish) => {
        const product = products.get(dish.id);
        return {
            ...dish,
            categoryIds: product
                ? categoryIdsOf(product, stored.categories)
                : [],
            rating: stored.ratings.get(dish.id) ?? null,
        };
    });
}

export function assemblePackages(
    dishes: readonly SaleDish[],
    stored: StoredPackages & Pick<StoredSale, 'packages'>,
): SalePackage[] {
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
    return stored.packages
        .map((product) => toSalePackage(product, stored, dishesById))
        .toSorted(inOrder);
}

export function assembleCatalogue(stored: StoredCatalogue, now: Date): Menu {
    const terms = stored.terms.map(toTerm);
    const dishes = stored.dishes
        .map((product) => toDish(product, stored, terms, now))
        .toSorted(inOrder);
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
    return {
        dishes,
        packages: stored.packages
            .map((product) => toPackage(product, stored, dishesById))
            .toSorted(inOrder),
        categories: stored.categories.map((category) =>
            toCategory(category, dishes),
        ),
        terms,
    };
}

export async function readCatalogue(
    scope: MedusaContainer,
    draftId: string | null = null,
): Promise<Menu> {
    const now = new Date();
    return assembleCatalogue(
        await readStoredCatalogue(scope, draftId, now),
        now,
    );
}
