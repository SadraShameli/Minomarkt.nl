import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import { toCents } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { stateOf } from './state-of.ts';

const StoredList = z.object({
    ends_at: z.coerce.date().nullable(),
    id: z.string(),
    price_list_rules: z.array(z.unknown()).default([]),
    starts_at: z.coerce.date().nullable(),
    status: z.enum(PriceListStatus),
    title: z.string(),
    type: z.enum(PriceListType),
});

const StoredPrices = z.array(
    z.object({
        amount: z.union([z.number(), z.string()]),
        currency_code: z.string(),
        id: z.string(),
        max_quantity: z.unknown().optional(),
        min_quantity: z.unknown().optional(),
        price_list: StoredList.nullish(),
        price_rules: z.array(z.unknown()).default([]),
        price_set_id: z.string(),
    }),
);

const VariantsOfSets = z.array(
    z.object({ price_set_id: z.string(), variant_id: z.string() }),
);

export interface OfferDays {
    readonly endsAt: Date | null;
    readonly startsAt: Date | null;
}

export interface OfferList extends OfferDays {
    readonly hasRules: boolean;
    readonly id: string | null;
    readonly status: PriceListStatus;
    readonly title: string;
    readonly type: PriceListType;
}

export interface OfferPrice {
    readonly cents: Cents | null;
    readonly currency: string;
    readonly hasLimits: boolean;
    readonly id: string | null;
    readonly variantId: string;
}

export interface StoredOffer extends OfferPrice {
    readonly cents: Cents;
    readonly id: string;
    readonly list: OfferList & { readonly id: string };
}

export function savedStateOfOffer({ cents, list }: StoredOffer): string {
    return stateOf([
        cents,
        list.startsAt?.toISOString() ?? null,
        list.endsAt?.toISOString() ?? null,
    ]);
}

type PriceFilter =
    | { readonly id: string }
    | { readonly price_list_id: string[] }
    | { readonly price_set_id: string[] };

export function isOver({ endsAt }: OfferDays, now: Date): boolean {
    return endsAt !== null && endsAt <= now;
}

function toList(list: z.infer<typeof StoredList>): StoredOffer['list'] {
    return {
        endsAt: list.ends_at,
        hasRules: list.price_list_rules.length > 0,
        id: list.id,
        startsAt: list.starts_at,
        status: list.status,
        title: list.title,
        type: list.type,
    };
}

async function readLinks(
    scope: MedusaContainer,
    filters: { price_set_id: string[] } | { variant_id: string[] },
): Promise<z.infer<typeof VariantsOfSets>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant_price_set',
            fields: ['price_set_id', 'variant_id'],
            filters,
        });
    return VariantsOfSets.parse(data);
}

async function readPrices(
    scope: MedusaContainer,
    filter: PriceFilter,
): Promise<StoredOffer[]> {
    const prices = StoredPrices.parse(
        await scope.resolve(Modules.PRICING).listPrices(filter, {
            relations: [
                'price_list',
                'price_list.price_list_rules',
                'price_rules',
            ],
            take: null,
        }),
    ).filter(({ price_list }) => price_list);
    if (prices.length === 0) {
        return [];
    }
    const links = await readLinks(scope, {
        price_set_id: prices.map(({ price_set_id }) => price_set_id),
    });
    return prices.flatMap((price): StoredOffer[] => {
        const link = links.find(
            ({ price_set_id }) => price_set_id === price.price_set_id,
        );
        return price.price_list && link
            ? [
                  {
                      cents: toCents(price.amount),
                      currency: price.currency_code,
                      hasLimits:
                          price.price_rules.length > 0 ||
                          (price.min_quantity ?? null) !== null ||
                          (price.max_quantity ?? null) !== null,
                      id: price.id,
                      list: toList(price.price_list),
                      variantId: link.variant_id,
                  },
              ]
            : [];
    });
}

export async function readOffersOfVariants(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<StoredOffer[]> {
    if (variantIds.length === 0) {
        return [];
    }
    const links = await readLinks(scope, { variant_id: [...variantIds] });
    return links.length === 0
        ? []
        : readPrices(scope, {
              price_set_id: links.map(({ price_set_id }) => price_set_id),
          });
}

export async function readOffer(
    scope: MedusaContainer,
    priceId: string,
): Promise<StoredOffer> {
    const [offer] = await readPrices(scope, { id: priceId });
    return offer ?? throwProblem(ProblemCode.NotFound, {});
}

export function readOffersInLists(
    scope: MedusaContainer,
    listIds: readonly string[],
): Promise<StoredOffer[]> {
    return listIds.length === 0
        ? Promise.resolve([])
        : readPrices(scope, { price_list_id: [...listIds] });
}

export async function readOfferLists(
    scope: MedusaContainer,
    id?: string,
): Promise<StoredOffer['list'][]> {
    const lists = await scope
        .resolve(Modules.PRICING)
        .listPriceLists(id === undefined ? {} : { id: [id] }, {
            relations: ['price_list_rules'],
            take: null,
        });
    return z.array(StoredList).parse(lists).map(toList);
}
