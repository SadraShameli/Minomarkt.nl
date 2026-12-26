import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { toCents } from '@minomarkt/money';
import { z } from 'zod';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { PriceChange } from '../../modules/dish/models/price-change.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { readSubjects, sendDishChanged } from './subjects.ts';

const CURRENCY = 'eur';

type NewPriceRow = Pick<
    InferTypeOf<typeof PriceChange>,
    'offer_cents' | 'price_cents' | 'valid_from' | 'valid_to'
>;

export type PriceRow = NewPriceRow &
    Pick<InferTypeOf<typeof PriceChange>, 'created_at'>;

type VariantRow = NewPriceRow & { variant_id: string };

export interface Price {
    readonly offerCents: number | null;
    readonly priceCents: number;
}

export interface Offer {
    readonly from: Date | null;
    readonly offerCents: number;
    readonly to: Date | null;
}

export interface MedusaPrice {
    readonly offers: readonly Offer[];
    readonly priceCents: number;
}

export interface PriceOfVariant extends MedusaPrice {
    readonly productId: string;
}

export interface WrittenPrices {
    readonly productIds: readonly string[];
    readonly undo: readonly VariantRow[];
}

const StoredVariant = z.object({
    id: z.string(),
    product_id: z.string(),
    price_set: z.object({ id: z.string() }).nullish(),
});

const StoredPrice = z.object({
    price_set_id: z.string(),
    amount: z.union([z.number(), z.string()]),
    min_quantity: z.unknown().optional(),
    max_quantity: z.unknown().optional(),
    price_rules: z.array(z.unknown()).default([]),
    price_list: z
        .object({
            type: z.enum(PriceListType),
            status: z.enum(PriceListStatus),
            starts_at: z.coerce.date().nullable(),
            ends_at: z.coerce.date().nullable(),
        })
        .nullish(),
});
type StoredPrice = z.infer<typeof StoredPrice>;

function countsForEverybody(price: StoredPrice): boolean {
    return (
        price.price_rules.length === 0 &&
        (price.min_quantity ?? null) === null &&
        (price.max_quantity ?? null) === null
    );
}

function toMedusaPrice(
    prices: readonly StoredPrice[],
    now: Date,
): MedusaPrice | null {
    const normal = prices.find(({ price_list }) => !price_list);
    if (!normal) {
        return null;
    }
    const priceCents = toCents(normal.amount);
    const offers = prices.flatMap(({ amount, price_list: list }): Offer[] => {
        const offerCents = toCents(amount);
        const counts =
            list?.type === PriceListType.SALE &&
            list.status === PriceListStatus.ACTIVE &&
            (list.ends_at === null || list.ends_at > now) &&
            offerCents < priceCents;
        return counts
            ? [{ from: list.starts_at, offerCents, to: list.ends_at }]
            : [];
    });
    return { offers, priceCents };
}

export async function readMedusaPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
    now: Date,
): Promise<ReadonlyMap<string, PriceOfVariant>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'variant',
            fields: ['id', 'product_id', 'price_set.id'],
            filters: { id: [...variantIds] },
        });
    const variants = z.array(StoredVariant).parse(data);
    const stored = await scope.resolve(Modules.PRICING).listPrices(
        {
            currency_code: CURRENCY,
            price_set_id: variants.flatMap(({ price_set }) =>
                price_set ? [price_set.id] : [],
            ),
        },
        { relations: ['price_list', 'price_rules'] },
    );
    const prices = z
        .array(StoredPrice)
        .parse(stored)
        .filter(countsForEverybody);
    return new Map(
        variants.flatMap((variant): [string, PriceOfVariant][] => {
            const { id, price_set, product_id } = variant;
            const price = toMedusaPrice(
                prices.filter(
                    ({ price_set_id }) => price_set_id === price_set?.id,
                ),
                now,
            );
            return price ? [[id, { ...price, productId: product_id }]] : [];
        }),
    );
}

export function inWrittenOrder(one: PriceRow, other: PriceRow): number {
    return (
        one.created_at.getTime() - other.created_at.getTime() ||
        one.valid_from.getTime() - other.valid_from.getTime() ||
        Number(one.offer_cents !== null) - Number(other.offer_cents !== null)
    );
}

export function priceAt(
    rows: readonly PriceRow[],
    moment: Date,
): Price | null {
    const row = rows
        .filter(
            ({ valid_from, valid_to }) =>
                valid_from <= moment &&
                (valid_to === null || valid_to > moment),
        )
        .toSorted(inWrittenOrder)
        .at(-1);
    return row
        ? { offerCents: row.offer_cents, priceCents: row.price_cents }
        : null;
}

function laterOf(one: Date | null, other: Date): Date {
    return one !== null && one > other ? one : other;
}

export function findNewRows(
    history: readonly PriceRow[],
    { offers, priceCents }: MedusaPrice,
    now: Date,
): NewPriceRow[] {
    const normalRow: NewPriceRow = {
        price_cents: priceCents,
        offer_cents: null,
        valid_from: now,
        valid_to: null,
    };
    const offerRows = offers.map(
        ({ from, offerCents, to }): NewPriceRow => ({
            price_cents: priceCents,
            offer_cents: offerCents,
            valid_from: laterOf(from, now),
            valid_to: to,
        }),
    );
    const all = [normalRow, ...offerRows];
    const written = (rows: readonly NewPriceRow[]): PriceRow[] =>
        rows.map((row) => ({ ...row, created_at: now }));
    const moments = [...history, ...all]
        .flatMap(({ valid_from, valid_to }) => [valid_from, valid_to ?? now])
        .filter((moment) => moment > now)
        .concat(now);
    const givesTheSame = (rows: readonly NewPriceRow[]): boolean =>
        moments.every((moment) => {
            const wanted = priceAt(written(all), moment);
            const found = priceAt([...history, ...written(rows)], moment);
            return (
                found?.priceCents === wanted?.priceCents &&
                found?.offerCents === wanted?.offerCents
            );
        });
    return [[], offerRows].find(givesTheSame) ?? all;
}

export function findUndoRows(
    history: readonly PriceRow[],
    now: Date,
): NewPriceRow[] {
    const rows = history.toSorted(inWrittenOrder);
    const lastNormal = rows.findLastIndex(
        ({ offer_cents, valid_from, valid_to }) =>
            offer_cents === null && valid_to === null && valid_from <= now,
    );
    return rows
        .slice(Math.max(lastNormal, 0))
        .filter(({ valid_to }) => valid_to === null || valid_to > now)
        .map(({ offer_cents, price_cents, valid_from, valid_to }) => ({
            offer_cents,
            price_cents,
            valid_from: laterOf(valid_from, now),
            valid_to,
        }));
}

export async function recordPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<WrittenPrices> {
    const now = new Date();
    const dishes = scope.resolve<DishService>(DISH_MODULE);
    const prices = await readMedusaPrices(scope, variantIds, now);
    const history = Map.groupBy(
        await dishes.listPriceChanges({ variant_id: [...prices.keys()] }),
        ({ variant_id }) => variant_id,
    );
    const changes = [...prices].flatMap(([variantId, price]) => {
        const before = history.get(variantId) ?? [];
        const rows = findNewRows(before, price, now);
        const ofVariant = (row: NewPriceRow): VariantRow => ({
            ...row,
            variant_id: variantId,
        });
        return rows.length === 0
            ? []
            : [
                  {
                      productId: price.productId,
                      rows: rows.map(ofVariant),
                      undo: findUndoRows(before, now).map(ofVariant),
                  },
              ];
    });
    if (changes.length > 0) {
        await dishes.createPriceChanges(changes.flatMap(({ rows }) => rows));
    }
    return {
        productIds: [...new Set(changes.map(({ productId }) => productId))],
        undo: changes.flatMap(({ undo }) => undo),
    };
}

export async function takeBackPrices(
    scope: MedusaContainer,
    { undo }: WrittenPrices,
): Promise<void> {
    if (undo.length > 0) {
        await scope
            .resolve<DishService>(DISH_MODULE)
            .createPriceChanges([...undo]);
    }
}

export async function keepPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
    eventGroupId?: string,
): Promise<WrittenPrices> {
    const written = await recordPrices(scope, variantIds);
    try {
        await sendDishChanged(
            scope,
            await readSubjects(scope, written.productIds),
            eventGroupId,
        );
    } catch (error) {
        await takeBackPrices(scope, written);
        throw error;
    }
    return written;
}

export const writePriceChange = createStep(
    'write-price-change',
    async (
        { variantIds }: { variantIds: readonly string[] },
        { container, eventGroupId },
    ) => {
        const written = await keepPrices(container, variantIds, eventGroupId);
        return new StepResponse(written.productIds, written);
    },
    async (written, { container }) => {
        if (written) {
            await takeBackPrices(container, written);
        }
    },
);
