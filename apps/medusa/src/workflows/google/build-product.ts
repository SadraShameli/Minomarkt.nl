import { lowestPrice } from '@minomarkt/money';
import { coolingOff } from '@minomarkt/shared/cooling-off';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { CoolingOff } from '@minomarkt/shared/values/order';

import type { Offer } from '~/workflows/catalogue/write-price-change';
import { isOrderable } from '~/workflows/menu/dish-state';

import { cutText } from './menu-labels';

export const CONTENT_LANGUAGE = 'nl';
export const FEED_LABEL = 'NL';

const COUNTRY = 'NL';
const CURRENCY = 'EUR';
const OFFER_PREFIX = 'gla_';
const MICROS_PER_CENT = 10_000;
const LONGEST_TITLE = 150;
const LONGEST_DESCRIPTION = 5000;
const MOST_OTHER_PHOTOS = 10;
const MOST_CATEGORIES = 10;
const COOLING_OFF_DAYS = '14';

const ProductAvailability = {
    InStock: 'IN_STOCK',
    OutOfStock: 'OUT_OF_STOCK',
} as const;

export type ProductAvailability =
    (typeof ProductAvailability)[keyof typeof ProductAvailability];

export interface ProductCategory extends Pick<Category, 'kind' | 'name'> {
    readonly parentNames: readonly string[];
}

export interface ProductSource {
    readonly categories: readonly ProductCategory[];
    readonly dish: Dish;
    readonly googleId: string;
    readonly now: Date;
    readonly offers: readonly Offer[];
    readonly siteAddress: string;
}

interface GooglePrice {
    readonly amountMicros: string;
    readonly currencyCode: typeof CURRENCY;
}

interface SalePrice {
    readonly salePrice?: GooglePrice;
    readonly salePriceEffectiveDate?: {
        readonly endTime: string;
        readonly startTime: string;
    };
}

interface ProductReturns {
    readonly countries: readonly string[];
    readonly itemConditions?: readonly string[];
    readonly methods?: readonly string[];
    readonly outcomes?: readonly string[];
    readonly shippingFee?: GooglePrice;
    readonly shippingFeeType?: string;
    readonly windowDays?: string;
    readonly windowType: string;
}

export interface GoogleProduct {
    readonly contentLanguage: typeof CONTENT_LANGUAGE;
    readonly feedLabel: typeof FEED_LABEL;
    readonly offerId: string;
    readonly productAttributes: SalePrice & {
        readonly additionalImageLinks: readonly string[];
        readonly availability: ProductAvailability;
        readonly description: string;
        readonly imageLink?: string;
        readonly link: string;
        readonly price: GooglePrice;
        readonly productTypes: readonly string[];
        readonly returns: readonly ProductReturns[];
        readonly title: string;
    };
}

function priceOf(cents: Cents): GooglePrice {
    return {
        amountMicros: String(cents * MICROS_PER_CENT),
        currencyCode: CURRENCY,
    };
}

function hasStarted({ from }: Offer, now: Date): boolean {
    return from === null || from <= now;
}

function salePriceOf(
    { requiredCents }: Dish,
    offers: readonly Offer[],
    now: Date,
): SalePrice {
    const running = offers
        .filter((offer) => hasStarted(offer, now))
        .toSorted((one, other) => one.offerCents - other.offerCents);
    const planned = offers
        .filter((offer) => !hasStarted(offer, now) && offer.to !== null)
        .toSorted(
            (one, other) =>
                Number(one.from) - Number(other.from) ||
                one.offerCents - other.offerCents,
        );
    const offer = running[0] ?? planned[0];
    if (!offer) {
        return {};
    }
    const { from, offerCents, to } = offer;
    return {
        salePrice: priceOf(offerCents + requiredCents),
        ...(from &&
            to && {
                salePriceEffectiveDate: {
                    endTime: to.toISOString(),
                    startTime: from.toISOString(),
                },
            }),
    };
}

function returnsOf(
    { packaged }: Dish,
    categories: readonly ProductCategory[],
): ProductReturns {
    const answer = coolingOff([
        { categoryKinds: categories.map(({ kind }) => kind), packaged },
    ]);
    return answer === CoolingOff.All
        ? {
              countries: [COUNTRY],
              itemConditions: ['NEW'],
              methods: ['IN_STORE'],
              outcomes: ['REFUND'],
              shippingFee: priceOf(0),
              shippingFeeType: 'CUSTOMER_RESPONSIBILITY',
              windowDays: COOLING_OFF_DAYS,
              windowType: 'FINITE_RETURN_WINDOW',
          }
        : { countries: [COUNTRY], windowType: 'NO_RETURNS' };
}

export function offerIdOf(googleId: string): string {
    return `${OFFER_PREFIX}${googleId}`;
}

export function buildProduct({
    categories,
    dish,
    googleId,
    now,
    offers,
    siteAddress,
}: ProductSource): GoogleProduct {
    const priceCents = lowestPrice({ ...dish, offer: null });
    if (priceCents === null) {
        throw new Error(`Dish ${dish.id} has no price for Google`);
    }
    const onSite = (address: string): string =>
        new URL(address, siteAddress).href;
    const [photo, ...others] = [
        ...new Set(dish.photos.map(({ address }) => onSite(address))),
    ];
    return {
        contentLanguage: CONTENT_LANGUAGE,
        feedLabel: FEED_LABEL,
        offerId: offerIdOf(googleId),
        productAttributes: {
            additionalImageLinks: others.slice(0, MOST_OTHER_PHOTOS),
            availability: isOrderable(dish)
                ? ProductAvailability.InStock
                : ProductAvailability.OutOfStock,
            description: cutText(
                dish.description.trim() || dish.text || dish.name,
                LONGEST_DESCRIPTION,
            ),
            ...(photo !== undefined && { imageLink: photo }),
            link: onSite(`/gerecht/${dish.address}/`),
            price: priceOf(priceCents),
            productTypes: categories
                .slice(0, MOST_CATEGORIES)
                .map(({ name, parentNames }) =>
                    [...parentNames, name].join(' > '),
                ),
            returns: [returnsOf(dish, categories)],
            ...salePriceOf(dish, offers, now),
            title: cutText(dish.name, LONGEST_TITLE),
        },
    };
}
