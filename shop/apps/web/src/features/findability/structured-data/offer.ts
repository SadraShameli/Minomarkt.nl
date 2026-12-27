import { priceOfPiece, toEuros } from '@minomarkt/money';
import { coolingOff, type CoolingOffLine } from '@minomarkt/shared/cooling-off';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { CoolingOff } from '@minomarkt/shared/values/order';
import type { MerchantReturnPolicy, OfferLeaf } from 'schema-dts';

import { NodeName, referTo } from './ids';
import { COUNTRY, CURRENCY } from './shop-facts';
import { withoutEmpty } from './without-empty';

const COOLING_OFF_DAYS = 14;

export const OfferState = {
    InStock: 'https://schema.org/InStock',
    OutOfStock: 'https://schema.org/OutOfStock',
    PreOrder: 'https://schema.org/PreOrder',
} as const;

export type OfferState = (typeof OfferState)[keyof typeof OfferState];

type PricedDish = Pick<Dish, 'choiceGroups' | 'offer' | 'priceCents'>;

interface OfferDetails {
    readonly address: string;
    readonly lines: readonly CoolingOffLine[];
    readonly priceCents: Cents;
    readonly siteAddress: string;
    readonly state: OfferState;
    readonly wasCents: Cents | null;
}

function lowestOfGroup(
    group: ChoiceGroup,
    groups: readonly ChoiceGroup[],
): Cents {
    const prices = group.choices
        .filter(({ available }) => available)
        .map(({ id, priceCents }) =>
            groups
                .filter(
                    ({ required, shownWhen }) =>
                        required &&
                        shownWhen?.groupId === group.id &&
                        shownWhen.choiceIds.includes(id),
                )
                .reduce(
                    (total, next) => total + lowestOfGroup(next, groups),
                    priceCents,
                ),
        )
        .toSorted((one, other) => one - other);
    return prices
        .slice(0, Math.max(1, group.minimum))
        .reduce((total, price) => total + price, 0);
}

export function requiredChoicesCents(
    groups: readonly ChoiceGroup[],
): readonly { readonly priceCents: Cents }[] {
    return groups
        .filter(({ required, shownWhen }) => required && shownWhen === null)
        .map((group) => ({ priceCents: lowestOfGroup(group, groups) }));
}

export function lowestPrice({
    choiceGroups,
    offer,
    priceCents,
}: PricedDish): Cents | null {
    const dishCents = offer?.priceCents ?? priceCents;
    return dishCents === null
        ? null
        : priceOfPiece({
              choices: requiredChoicesCents(choiceGroups),
              dishCents,
          });
}

export function stateOfDish(availability: DishAvailability): OfferState {
    switch (availability) {
        case DishAvailability.Available: {
            return OfferState.InStock;
        }
        case DishAvailability.PreorderOpen: {
            return OfferState.PreOrder;
        }
        case DishAvailability.NoPrice:
        case DishAvailability.PreorderClosed:
        case DishAvailability.PreorderFull:
        case DishAvailability.SoldOut: {
            return OfferState.OutOfStock;
        }
    }
}

function returnPolicy(
    lines: readonly CoolingOffLine[],
): MerchantReturnPolicy | null {
    switch (coolingOff(lines).answer) {
        case CoolingOff.All: {
            return {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: COUNTRY,
                merchantReturnDays: COOLING_OFF_DAYS,
                returnMethod: 'https://schema.org/ReturnInStore',
                returnPolicyCategory:
                    'https://schema.org/MerchantReturnFiniteReturnWindow',
            };
        }
        case CoolingOff.None: {
            return {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: COUNTRY,
                returnPolicyCategory:
                    'https://schema.org/MerchantReturnNotPermitted',
            };
        }
        case CoolingOff.Part: {
            return null;
        }
    }
}

export function offerNode({
    address,
    lines,
    priceCents,
    siteAddress,
    state,
    wasCents,
}: OfferDetails): OfferLeaf {
    return withoutEmpty({
        '@type': 'Offer',
        availability: state,
        hasMerchantReturnPolicy: returnPolicy(lines),
        price: toEuros(priceCents),
        priceCurrency: CURRENCY,
        priceSpecification:
            wasCents === null || wasCents === priceCents
                ? null
                : {
                      '@type': 'UnitPriceSpecification' as const,
                      price: toEuros(wasCents),
                      priceCurrency: CURRENCY,
                      priceType: 'https://schema.org/StrikethroughPrice',
                  },
        seller: referTo(NodeName.Restaurant, siteAddress),
        shippingDetails: {
            '@type': 'OfferShippingDetails',
            doesNotShip: true,
            shippingDestination: {
                '@type': 'DefinedRegion',
                addressCountry: COUNTRY,
            },
        },
        url: address,
    });
}
