import type { MedusaContainer } from '@medusajs/framework/types';
import { PriceListStatus, PriceListType } from '@medusajs/framework/utils';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Cents, Id, Moment } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { knownSince, wasPriceCents } from '../menu/dish-price.ts';
import { readDishVariantId } from './dish-variant.ts';
import { endOffer } from './end-offer.ts';
import {
    isOver,
    readOffer,
    readOfferLists,
    readOffersInLists,
    readOffersOfVariants,
    type StoredOffer,
} from './offer-rows.ts';
import { readDishesOfVariants } from './offer-rules.ts';
import { NO_PRICES, setOffer } from './set-offer.ts';
import { asStaff } from './staff-work.ts';
import {
    priceAt,
    type PriceRow,
    readMedusaPrices,
} from './write-price-change.ts';

const CURRENCY = 'eur';

export const OfferState = {
    Draft: 'draft',
    Ended: 'ended',
    Planned: 'planned',
    Running: 'running',
} as const;

export type OfferState = (typeof OfferState)[keyof typeof OfferState];

export const NoWasPrice = {
    NotCheaper: 'not_cheaper',
    TooNew: 'too_new',
} as const;

export type NoWasPrice = (typeof NoWasPrice)[keyof typeof NoWasPrice];

const NamedDish = z.object({ id: Id, name: z.string() });

export const OfferForOwner = z.object({
    dish: NamedDish,
    endsAt: Moment.nullable(),
    id: Id,
    listId: Id,
    listName: z.string(),
    offerCents: Cents,
    otherDishes: z.array(NamedDish),
    priceCents: Cents.nullable(),
    startsAt: Moment.nullable(),
    state: z.enum(OfferState),
    wasCents: Cents.nullable(),
    whyNoWasPrice: z.enum(NoWasPrice).nullable(),
});

export type OfferForOwner = z.infer<typeof OfferForOwner>;

const Days = {
    ends_at: Moment.nullable(),
    starts_at: Moment.nullable(),
};

export const OfferChangeBody = z.strictObject({
    ...Days,
    price_cents: z.int().positive(),
});

export type OfferChangeBody = z.infer<typeof OfferChangeBody>;

export const NewOfferBody = OfferChangeBody.extend({ dish_id: Id });

export type NewOfferBody = z.infer<typeof NewOfferBody>;

export const OffersQuestion = z.object({ dish: Id.optional() });

type WasPrice = Pick<OfferForOwner, 'wasCents' | 'whyNoWasPrice'>;

export function wasPriceOf(
    history: readonly PriceRow[],
    {
        endsAt,
        offerCents,
        priceCents,
        startsAt,
    }: {
        readonly endsAt: Date | null;
        readonly offerCents: Cents;
        readonly priceCents: Cents;
        readonly startsAt: Date | null;
    },
    now: Date,
): WasPrice {
    const moment = startsAt !== null && startsAt > now ? startsAt : now;
    const isKnown = priceAt(history, moment)?.offerCents === offerCents;
    const rows: readonly PriceRow[] = isKnown
        ? history
        : [
              ...history,
              {
                  created_at: now,
                  offer_cents: offerCents,
                  price_cents: priceCents,
                  valid_from: moment,
                  valid_to: endsAt,
              },
          ];
    const wasCents = wasPriceCents(rows, offerCents, moment);
    if (wasCents !== null) {
        return { wasCents, whyNoWasPrice: null };
    }
    const start = startsAt !== null && startsAt < moment ? startsAt : moment;
    return {
        wasCents: null,
        whyNoWasPrice:
            priceAt(rows, knownSince(start)) === null
                ? NoWasPrice.TooNew
                : NoWasPrice.NotCheaper,
    };
}

function stateOfOffer({ list }: StoredOffer, now: Date): OfferState {
    if (list.status === PriceListStatus.DRAFT) {
        return OfferState.Draft;
    }
    if (isOver(list, now)) {
        return OfferState.Ended;
    }
    return list.startsAt !== null && list.startsAt > now
        ? OfferState.Planned
        : OfferState.Running;
}

async function describeOffers(
    scope: MedusaContainer,
    offers: readonly StoredOffer[],
): Promise<OfferForOwner[]> {
    const now = new Date();
    const inLists = await readOffersInLists(scope, [
        ...new Set(offers.map(({ list }) => list.id)),
    ]);
    const variantIds = [
        ...new Set(inLists.map(({ variantId }) => variantId)),
    ];
    const [dishes, prices, history] = await Promise.all([
        readDishesOfVariants(scope, variantIds),
        readMedusaPrices(scope, variantIds, now),
        scope
            .resolve<DishService>(DISH_MODULE)
            .listPriceChanges({ variant_id: variantIds }),
    ]);
    return offers.flatMap((offer): OfferForOwner[] => {
        const { cents: offerCents, id, list, variantId } = offer;
        const dish = dishes.get(variantId);
        const priceCents = prices.get(variantId)?.priceCents ?? null;
        const was: WasPrice =
            priceCents === null
                ? { wasCents: null, whyNoWasPrice: NoWasPrice.TooNew }
                : wasPriceOf(
                      history.filter((row) => row.variant_id === variantId),
                      { ...list, offerCents, priceCents },
                      now,
                  );
        return dish
            ? [
                  {
                      ...was,
                      dish,
                      endsAt: list.endsAt?.toISOString() ?? null,
                      id,
                      listId: list.id,
                      listName: list.title,
                      offerCents,
                      otherDishes: inLists.flatMap((other) =>
                          other.list.id === list.id && other.id !== id
                              ? (dishes.get(other.variantId) ?? [])
                              : [],
                      ),
                      priceCents,
                      startsAt: list.startsAt?.toISOString() ?? null,
                      state: stateOfOffer(offer, now),
                  },
              ]
            : [];
    });
}

export async function readOffers(
    scope: MedusaContainer,
    dishId?: string,
): Promise<OfferForOwner[]> {
    const offers =
        dishId === undefined
            ? await readOffersInLists(
                  scope,
                  (await readOfferLists(scope)).map(({ id }) => id),
              )
            : await readOffersOfVariants(scope, [
                  await readDishVariantId(scope, dishId),
              ]);
    const described = await describeOffers(
        scope,
        offers.filter(({ list }) => list.type === PriceListType.SALE),
    );
    return described.toSorted((one, other) =>
        (other.startsAt ?? '').localeCompare(one.startsAt ?? ''),
    );
}

export async function readOneOffer(
    scope: MedusaContainer,
    id: string,
): Promise<OfferForOwner> {
    const [offer] = await describeOffers(scope, [await readOffer(scope, id)]);
    return offer ?? throwProblem(ProblemCode.NotFound, {});
}

function isSameMoment(one: string | null, other: string | null): boolean {
    return one === null || other === null
        ? one === other
        : Date.parse(one) === Date.parse(other);
}

function amountOf(cents: Cents): number {
    return Number(toEuros(cents));
}

export function startMakingOffer(
    scope: MedusaContainer,
    person: StaffPerson,
    { dish_id, price_cents, ...days }: NewOfferBody,
): Promise<OfferForOwner> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: dish_id },
        async (act) => {
            const variantId = await readDishVariantId(scope, dish_id);
            const dish = (await readDishesOfVariants(scope, [variantId])).get(
                variantId,
            );
            const { result } = await setOffer(scope).run({
                input: {
                    ...act,
                    list: {
                        ...days,
                        description: '',
                        status: PriceListStatus.ACTIVE,
                        title: `Aanbieding ${dish?.name ?? ''}`.trim(),
                        type: PriceListType.SALE,
                    },
                    listId: null,
                    prices: {
                        ...NO_PRICES,
                        create: [
                            {
                                amount: amountOf(price_cents),
                                currency_code: CURRENCY,
                                variant_id: variantId,
                            },
                        ],
                    },
                },
            });
            const [offer] = await readOffersInLists(scope, [result.listId]);
            return offer
                ? readOneOffer(scope, offer.id)
                : throwProblem(ProblemCode.NotFound, {});
        },
    );
}

export function startChangingOffer(
    scope: MedusaContainer,
    person: StaffPerson,
    id: string,
    { price_cents, ...days }: OfferChangeBody,
): Promise<OfferForOwner> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: id },
        async (act) => {
            const offer = await readOffer(scope, id);
            const { endsAt, otherDishes, startsAt } = await readOneOffer(
                scope,
                id,
            );
            const hasSameDays =
                isSameMoment(days.ends_at, endsAt) &&
                isSameMoment(days.starts_at, startsAt);
            if (!hasSameDays && otherDishes.length > 0) {
                throwProblem(ProblemCode.StillUsed, { by: otherDishes });
            }
            await setOffer(scope).run({
                input: {
                    ...act,
                    list: hasSameDays ? {} : days,
                    listId: offer.list.id,
                    prices: {
                        ...NO_PRICES,
                        update: [
                            {
                                amount: amountOf(price_cents),
                                currency_code: CURRENCY,
                                id,
                                variant_id: offer.variantId,
                            },
                        ],
                    },
                },
            });
            return readOneOffer(scope, id);
        },
    );
}

export async function startEndingOffer(
    scope: MedusaContainer,
    person: StaffPerson,
    priceId: string,
): Promise<{ readonly id: string }> {
    await asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: priceId },
        async (act) => {
            await endOffer(scope).run({ input: { ...act, priceId } });
        },
    );
    return { id: priceId };
}
