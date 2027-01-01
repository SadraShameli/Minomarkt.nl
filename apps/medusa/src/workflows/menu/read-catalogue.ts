import type { MedusaContainer } from '@medusajs/framework/types';
import { packageSaving, requiredChoicesCents, sumOf } from '@minomarkt/money';
import { choicePriceCents } from '@minomarkt/shared/choices/check-choices';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type {
    Category,
    DatedOffer,
    Dish,
    DishNow,
    Menu,
    Package,
    PackageNow,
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
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';

import { textOrNull } from '~/lib/text-or-null';
import { fieldsOfCategory } from '~/workflows/catalogue/read/read-category';

import {
    lacksRequiredAnswer,
    orderGroups,
    priceDependsOnChoice,
    withStartAnswer,
} from './dish-choices';
import { datedOffers, offerNow } from './dish-price';
import {
    availabilityOf,
    availableNow,
    isOrderable,
    preorderOf,
} from './dish-state';
import { namesOfIngredients } from './dish-text';
import { storedInLanguage, withTranslationsOf } from './in-language';
import { addressesIn, readEveryAddress } from './local-addresses';
import {
    type PhotoFacts,
    type ProductNow,
    readStoredCatalogue,
    type StoredCatalogue,
    type StoredCategory,
    type StoredDish,
    type StoredGroup,
    type StoredNow,
    type StoredPackages,
    type StoredProduct,
    type StoredSale,
    variantOf,
} from './stored-catalogue';

const VEGETARIAN_DIET = 'vegetarisch';
const SPICY_TAG = 'pittig';
const MOST_BEST_SOLD = 4;

type StoredItem = StoredPackages['packageItems'][number];

type SaleTag = Omit<Dish['tags'][number], 'titleLanguages'>;

export type SaleDish = {
    readonly tags: SaleTag[];
} & Omit<
    Dish,
    | 'categoryIds'
    | 'rating'
    | 'tags'
    | 'titleLanguages'
    | 'updatedAt'
    | 'vatClass'
>;

export type CardDish = SaleDish & Pick<Dish, 'categoryIds' | 'rating'>;

export type SaleNow = Pick<Dish, keyof DishNow>;

export interface AssembledNow {
    readonly dishes: readonly SaleNow[];
    readonly packages: readonly PackageNow[];
}

export type SalePackage = Omit<Package, 'titleLanguages' | 'updatedAt'>;

interface Placed {
    readonly googleId: string;
    readonly position: number;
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

function localAddressOf(
    { id }: { readonly id: string },
    { ownAddresses }: Pick<StoredSale, 'ownAddresses'>,
): Pick<Dish, 'localAddress'> {
    return { localAddress: ownAddresses?.get(id) };
}

function googleFactsOf(
    { id, metadata }: Pick<StoredProduct, 'id' | 'metadata'>,
    { dutchNames }: Pick<StoredSale, 'dutchNames'>,
): Pick<Dish, 'googleId' | 'googleName'> {
    return {
        googleId: metadata?.google_id ?? id,
        googleName: dutchNames?.get(id),
    };
}

function termsOf(stored: StoredSale): Term[] {
    return stored.terms.map((term) => ({
        ...toTerm(term),
        ...localAddressOf(term, stored),
    }));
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
    stored: StoredNow,
    terms: readonly Term[],
    now: Date,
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
                    ((own && availableNow(own, null, now)) ??
                        availableNow(choice, true, now)),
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
    stored: StoredNow,
    terms: readonly Term[],
    ingredientIds: ReadonlySet<string>,
    now: Date,
): ChoiceGroup[] {
    const groups = stored.dishGroups
        .filter(({ product_id }) => product_id === dishId)
        .flatMap(({ group_id, position }): ChoiceGroup[] => {
            const group = stored.groups.find(({ id }) => id === group_id);
            const choices = group
                ? toChoices(dishId, group, stored, terms, now)
                : [];
            return group && choices.length > 0
                ? [
                      {
                          id: group.id,
                          title: group.title,
                          dutchTitle: stored.dutchNames?.get(group.id),
                          helpText: group.help_text ?? '',
                          kind: group.kind,
                          required: group.required,
                          minimum: group.minimum,
                          maximum: group.maximum,
                          shownWhen: shownWhenOf(group),
                          choices,
                          position,
                          isSize: group.is_size,
                      },
                  ]
                : [];
        });
    return orderGroups(groups).map((group) =>
        withStartAnswer(group, ingredientIds),
    );
}

function lastOf(moments: readonly (Date | Moment)[]): Moment {
    return new Date(
        Math.max(...moments.map((moment) => new Date(moment).getTime())),
    ).toISOString();
}

function lastChangeOf(
    { id, updated_at }: StoredProduct,
    { versionMoments }: StoredCatalogue,
): Moment {
    return lastOf([updated_at, versionMoments.get(id) ?? updated_at]);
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

function detailsOf(
    { id }: ProductNow,
    { details }: StoredNow,
): StoredNow['details'][number] | undefined {
    return details.find(({ product_id }) => product_id === id);
}

function termsOfDish(
    { dish_terms }: ProductNow,
    terms: readonly Term[],
): Term[] {
    const ids = new Set(dish_terms.map(({ id }) => id));
    return terms.filter(({ id }) => ids.has(id));
}

function ingredientsOf(terms: readonly Term[]): Term[] {
    return terms.filter(({ kind }) => kind === TermKind.Ingredient);
}

function toSaleNow(
    product: ProductNow,
    stored: StoredNow,
    allTerms: readonly Term[],
    now: Date,
): SaleNow {
    const details = detailsOf(product, stored);
    const choiceGroups = groupsOf(
        product.id,
        stored,
        allTerms,
        new Set(
            ingredientsOf(termsOfDish(product, allTerms)).map(({ id }) => id),
        ),
        now,
    );
    const variantId = variantOf(product, stored.dishChoices)?.id ?? '';
    const price = stored.prices.get(variantId);
    const priceCents = price?.priceCents ?? null;
    const stock = stored.stock.get(variantId) ?? null;
    const preorder = preorderOf(
        details?.preorder_day ?? null,
        details?.order_until ?? null,
    );
    return {
        id: product.id,
        priceCents,
        priceFrom: priceDependsOnChoice(choiceGroups),
        requiredCents: requiredChoicesCents(choiceGroups),
        offer: price
            ? offerNow(price, stored.priceRows.get(variantId) ?? [], now)
            : null,
        availability: availabilityOf(
            {
                isOff:
                    (details !== undefined &&
                        !availableNow(details, true, now)) ||
                    stock === 0 ||
                    lacksRequiredAnswer(choiceGroups),
                preorder,
                priceCents,
            },
            now,
        ),
        preorder,
        choiceGroups,
        stock,
    };
}

function toSaleDish(
    product: StoredDish,
    stored: StoredSale,
    allTerms: readonly Term[],
    now: Date,
): SaleDish {
    const details = detailsOf(product, stored);
    const terms = termsOfDish(product, allTerms);
    const saleNow = toSaleNow(product, stored, allTerms, now);
    const photos = photosOf(product);
    const tags = product.tags.map(({ address, id, value }) => ({
        id,
        name: value,
        address,
        ...localAddressOf({ id }, stored),
    }));
    const isVegetarian = terms.some(
        ({ address, kind }) =>
            kind === TermKind.Diet && address === VEGETARIAN_DIET,
    );
    const isSpicy = tags.some(({ address }) => address === SPICY_TAG);
    return {
        ...saleNow,
        ...googleFactsOf(product, stored),
        address: product.handle,
        ...localAddressOf(product, stored),
        name: product.title,
        text:
            textOrNull(product.subtitle?.trim()) ??
            (product.text_is_ingredients
                ? namesOfIngredients(
                      ingredientsOf(terms).map(({ name }) => name),
                  )
                : ''),
        textIsIngredients: product.text_is_ingredients,
        photo: photos[0] ?? null,
        unit: details?.unit ?? DishUnit.Piece,
        depositCents: details?.deposit_cents ?? 0,
        labels: [
            ...(isVegetarian ? [DishLabel.Vegetarian] : []),
            ...(isSpicy ? [DishLabel.Spicy] : []),
        ],
        terms,
        hasChoices: saleNow.choiceGroups.length > 0,
        onePerOrder: details?.one_per_order ?? false,
        hiddenFromList: details?.hidden ?? false,
        position: details?.position ?? 0,
        description: product.description ?? '',
        descriptionIsIngredients: product.description_is_ingredients,
        usage: details?.usage_text ?? '',
        photos,
        tags,
        productNumber: variantOf(product, stored.dishChoices)?.sku ?? null,
        weightGrams:
            product.weight === null ? null : Math.round(product.weight),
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

function titleLanguagesOf(
    { id }: { readonly id: string },
    { titleLanguages }: Pick<StoredCatalogue, 'titleLanguages'>,
): Locale[] {
    return [...(titleLanguages.get(id) ?? [])];
}

function categoryIdsOf(
    { categories: own }: StoredProduct,
    categories: StoredCatalogue['categories'],
): string[] {
    const placeOf = (category: (typeof categories)[number]): number =>
        category.metadata?.kind ? 0 : 1;
    return categories
        .filter(({ id }) => own.some((category) => category.id === id))
        .toSorted((one, other) => placeOf(one) - placeOf(other))
        .map(({ id }) => id);
}

function toDish(
    product: StoredDish,
    stored: StoredCatalogue,
    allTerms: readonly Term[],
    now: Date,
): Dish {
    const dish = toSaleDish(product, stored, allTerms, now);
    return {
        ...dish,
        tags: dish.tags.map((tag) => ({
            ...tag,
            titleLanguages: titleLanguagesOf(tag, stored),
        })),
        titleLanguages: titleLanguagesOf(product, stored),
        categoryIds: categoryIdsOf(product, stored.categories),
        rating: stored.ratings.get(product.id) ?? null,
        vatClass: stored.vatClasses.get(product.id) ?? null,
        updatedAt: lastChangeOf(product, stored),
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
    dishes: ReadonlyMap<string, SaleNow>,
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
    dishes: ReadonlyMap<string, SaleNow>,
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
    product: ProductNow,
    { packageItems }: StoredPackages,
): StoredItem[] {
    return packageItems.filter(({ package_id }) => package_id === product.id);
}

function toPackageNow(
    product: ProductNow,
    stored: StoredPackages,
    dishes: ReadonlyMap<string, SaleNow>,
): PackageNow {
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
    return {
        id: product.id,
        price,
        priceCents: dishesCents === null ? null : dishesCents - savingCents,
        dishesCents,
        savingCents,
        requiredCents: sumOf(
            items,
            ({ amount, product_id }) =>
                (dishes.get(product_id)?.requiredCents ?? 0) * amount,
        ),
        available: items.length > 0 && unavailableDishIds.length === 0,
        unavailableDishIds,
    };
}

function toSalePackage(
    product: StoredProduct,
    stored: Pick<StoredSale, 'dutchNames' | 'ownAddresses'> & StoredPackages,
    dishes: ReadonlyMap<string, SaleNow>,
): SalePackage {
    const details = stored.packageDetails.find(
        ({ product_id }) => product_id === product.id,
    );
    const square = details?.square_photo ?? null;
    return {
        ...toPackageNow(product, stored, dishes),
        ...googleFactsOf(product, stored),
        address: product.handle,
        ...localAddressOf(product, stored),
        name: product.title,
        subtitle: details?.subtitle ?? '',
        description: product.description ?? '',
        photo: photosOf(product)[0] ?? null,
        squarePhoto: square ? toPhoto(square.photo_id, square.address) : null,
        items: itemsOf(product, stored).map(
            ({ amount, id, position, product_id }) => ({
                id,
                dishId: product_id,
                pieces: amount,
                position,
            }),
        ),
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
    return {
        ...toSalePackage(product, stored, dishes),
        titleLanguages: titleLanguagesOf(product, stored),
        updatedAt: lastChangeOf(product, stored),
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
    category: StoredCategory,
    stored: StoredCatalogue,
    dishes: readonly Dish[],
): Category {
    const {
        description,
        handle,
        id,
        metadata,
        name,
        parent_category_id,
        rank,
        updated_at,
    } = category;
    const photoId = metadata?.photo_id;
    const photoAddress = metadata?.photo_address;
    return {
        id,
        parentId: parent_category_id,
        address: handle,
        ...localAddressOf(category, stored),
        name,
        shortName: fieldsOfCategory(metadata ?? null, name).home_name ?? name,
        kind: metadata?.kind ?? null,
        text: description ?? '',
        photo: photoId && photoAddress ? toPhoto(photoId, photoAddress) : null,
        position: rank,
        homePosition: metadata?.home_position ?? null,
        hiddenPlaces: metadata?.hidden_places ?? [],
        bestSoldDishIds: bestSoldIn(id, dishes),
        searchTitle: metadata?.search_title ?? '',
        searchDescription: metadata?.search_description ?? '',
        titleLanguages: titleLanguagesOf(category, stored),
        updatedAt: lastOf([
            updated_at,
            ...dishes
                .filter(({ categoryIds }) => categoryIds.includes(id))
                .map(({ updatedAt }) => updatedAt),
        ]),
    };
}

export function assembleNow(
    stored: StoredNow & StoredPackages,
    now: Date,
): AssembledNow {
    const terms = stored.terms.map(toTerm);
    const dishes = stored.dishes.map((product) =>
        toSaleNow(product, stored, terms, now),
    );
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
    return {
        dishes,
        packages: stored.packages.map((product) =>
            toPackageNow(product, stored, dishesById),
        ),
    };
}

export function assembleSale(stored: StoredSale, now: Date): SaleDish[] {
    const terms = termsOf(stored);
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
    stored: Pick<StoredSale, 'dutchNames' | 'ownAddresses' | 'packages'> &
        StoredPackages,
): SalePackage[] {
    const dishesById = new Map(dishes.map((dish) => [dish.id, dish]));
    return stored.packages
        .map((product) => toSalePackage(product, stored, dishesById))
        .toSorted(inOrder);
}

function offersOf(stored: StoredCatalogue, now: Date): DatedOffer[] {
    return stored.dishes
        .flatMap((product) => {
            const variantId = variantOf(product, stored.dishChoices)?.id ?? '';
            const price = stored.prices.get(variantId);
            return price
                ? datedOffers(
                      price,
                      stored.priceRows.get(variantId) ?? [],
                      now,
                  ).map((offer) => ({ ...offer, dishId: product.id }))
                : [];
        })
        .toSorted((one, other) =>
            (one.startsAt ?? '').localeCompare(other.startsAt ?? ''),
        );
}

export function assembleCatalogue(stored: StoredCatalogue, now: Date): Menu {
    const terms = termsOf(stored);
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
            toCategory(category, stored, dishes),
        ),
        terms,
        offers: offersOf(stored, now),
    };
}

export type CatalogueReader = (language: Locale) => Promise<Menu>;

export async function openCatalogue(
    scope: MedusaContainer,
    draftId: string | null = null,
    languages: readonly Locale[] = LOCALES,
): Promise<CatalogueReader> {
    const now = new Date();
    const [addresses, stored] = await Promise.all([
        readEveryAddress(scope),
        readStoredCatalogue(scope, draftId, now),
    ]);
    let reading: Promise<MedusaContainer> | null = null;
    const inWords = async (language: Locale): Promise<StoredCatalogue> => {
        reading ??= withTranslationsOf(
            scope,
            languages.filter((one) => one !== DEFAULT_LOCALE),
        );
        return storedInLanguage(
            await reading,
            language,
            stored,
            addressesIn(addresses, language),
        );
    };
    return async (language) => ({
        ...assembleCatalogue(
            language === DEFAULT_LOCALE ? stored : await inWords(language),
            now,
        ),
        addresses,
    });
}

export async function readCatalogue(
    scope: MedusaContainer,
    draftId: string | null = null,
    language: Locale = DEFAULT_LOCALE,
): Promise<Menu> {
    const readIn = await openCatalogue(scope, draftId, [language]);
    return readIn(language);
}
