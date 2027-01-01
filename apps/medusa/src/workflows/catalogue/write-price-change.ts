import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { toCents } from '@minomarkt/money';
import { z } from 'zod';

import { DISH_MODULE } from '~/modules/dish/index';
import type { PriceChange } from '~/modules/dish/models/price-change';
import type { DishService } from '~/modules/dish/service';

import { isOver } from './offer-rows';
import { readSubjects, sendDishChanged } from './subjects';

const CURRENCY = 'eur';

type NewPriceRow = Pick<
    InferTypeOf<typeof PriceChange>,
    'offer_cents' | 'price_cents' | 'valid_from' | 'valid_to'
>;

export type PriceRow = NewPriceRow &
    Pick<InferTypeOf<typeof PriceChange>, 'created_at'>;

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
    readonly madeIds: readonly string[];
    readonly productIds: readonly string[];
}

const PRICES = `
    select "variant"."id" as "variant_id", "variant"."product_id",
        "price"."amount",
        case when "list"."id" is not null then jsonb_build_object(
            'type', "list"."type",
            'status', "list"."status",
            'startsAt', "list"."starts_at",
            'endsAt', "list"."ends_at"
        ) end as "list"
    from "product_variant" as "variant"
    join "product_variant_price_set" as "link"
        on "link"."variant_id" = "variant"."id"
        and "link"."deleted_at" is null
    join "price_set" as "set"
        on "set"."id" = "link"."price_set_id" and "set"."deleted_at" is null
    join "price"
        on "price"."price_set_id" = "set"."id"
        and "price"."deleted_at" is null
    left join "price_list" as "list"
        on "list"."id" = "price"."price_list_id"
        and "list"."deleted_at" is null
    where "variant"."deleted_at" is null and "variant"."id" = any(?)
        and "price"."currency_code" = ?
        and "price"."min_quantity" is null
        and "price"."max_quantity" is null
        and not exists (
            select from "price_rule" as "rule"
            where "rule"."price_id" = "price"."id"
                and "rule"."deleted_at" is null
        )
    order by "variant"."id", "price"."id"`;

const PriceOfList = z.object({
    amount: z.string(),
    list: z
        .object({
            endsAt: z.coerce.date().nullable(),
            startsAt: z.coerce.date().nullable(),
            status: z.enum(PriceListStatus),
            type: z.enum(PriceListType),
        })
        .nullable(),
    product_id: z.string(),
    variant_id: z.string(),
});
type PriceOfList = z.infer<typeof PriceOfList>;

const PricesOfLists = z.object({ rows: z.array(PriceOfList) });

function toMedusaPrice(
    prices: readonly PriceOfList[],
    now: Date,
): MedusaPrice | null {
    const normal = prices.find(({ list }) => list === null);
    if (!normal) {
        return null;
    }
    const priceCents = toCents(normal.amount);
    const offers = prices.flatMap(({ amount, list }): Offer[] => {
        const offerCents = toCents(amount);
        const counts =
            list?.type === PriceListType.SALE &&
            list.status === PriceListStatus.ACTIVE &&
            !isOver(list, now) &&
            offerCents < priceCents;
        return counts
            ? [{ from: list.startsAt, offerCents, to: list.endsAt }]
            : [];
    });
    return { offers, priceCents };
}

export async function readMedusaPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
    now: Date,
): Promise<ReadonlyMap<string, PriceOfVariant>> {
    const { rows } = PricesOfLists.parse(
        await scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .raw(PRICES, [[...variantIds], CURRENCY]),
    );
    const ofVariants = Map.groupBy(rows, ({ variant_id }) => variant_id);
    return new Map(
        [...ofVariants].flatMap(([id, prices]): [string, PriceOfVariant][] => {
            const price = toMedusaPrice(prices, now);
            const productId = prices[0]?.product_id;
            return price && productId ? [[id, { ...price, productId }]] : [];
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

export function priceAt(rows: readonly PriceRow[], moment: Date): Price | null {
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
    const offerRows = offers.map(({ from, offerCents, to }): NewPriceRow => ({
        price_cents: priceCents,
        offer_cents: offerCents,
        valid_from: laterOf(from, now),
        valid_to: to,
    }));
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

async function recordPrices(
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
        const rows = findNewRows(history.get(variantId) ?? [], price, now);
        return rows.map((row) => ({
            productId: price.productId,
            row: { ...row, variant_id: variantId },
        }));
    });
    const made =
        changes.length === 0
            ? []
            : await dishes.createPriceChanges(changes.map(({ row }) => row));
    return {
        madeIds: made.map(({ id }) => id),
        productIds: [...new Set(changes.map(({ productId }) => productId))],
    };
}

export async function takeBackPrices(
    scope: MedusaContainer,
    { madeIds }: WrittenPrices,
): Promise<void> {
    if (madeIds.length > 0) {
        await scope
            .resolve<DishService>(DISH_MODULE)
            .deletePriceChanges([...madeIds]);
    }
}

export async function keepPrices(
    scope: MedusaContainer,
    variantIds: readonly string[],
    eventGroupId?: string,
    { versionFollows = false }: { readonly versionFollows?: boolean } = {},
): Promise<WrittenPrices> {
    const written = await recordPrices(scope, variantIds);
    if (versionFollows) {
        return written;
    }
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
