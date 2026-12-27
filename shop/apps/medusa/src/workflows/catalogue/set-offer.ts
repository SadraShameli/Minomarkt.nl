import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MedusaError,
    PriceListStatus,
    PriceListType,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type {
    AdminCreatePriceListPriceType,
    AdminUpdatePriceListPriceType,
    AdminUpdatePriceListType,
} from '@medusajs/medusa/api/admin/price-lists/validators';
import {
    batchPriceListPricesWorkflow,
    createPriceListsWorkflow,
    updatePriceListsWorkflow,
} from '@medusajs/medusa/core-flows';
import { toCents } from '@minomarkt/money';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import {
    type OfferList,
    type OfferPrice,
    readOfferLists,
    readOffersInLists,
    savedStateOfOffer,
    type StoredOffer,
} from './offer-rows.ts';
import { readDishesOfVariants, requireOffer } from './offer-rules.ts';
import { type CatalogueAct, CatalogueWork } from './staff-work.ts';
import { refuseOtherState } from './state-of.ts';
import { writePriceChange } from './write-price-change.ts';

export interface OfferPriceChanges {
    readonly create: readonly AdminCreatePriceListPriceType[];
    readonly delete: readonly string[];
    readonly update: readonly AdminUpdatePriceListPriceType[];
}

export interface SetOfferInput extends CatalogueAct {
    readonly list: AdminUpdatePriceListType;
    readonly listId: string | null;
    readonly prices: OfferPriceChanges;
    readonly seen?: { readonly priceId: string; readonly state: string };
}

export interface OfferWritten {
    readonly createdPriceIds: readonly string[];
    readonly listId: string;
    readonly updatedPriceIds: readonly string[];
}

export const NO_PRICES: OfferPriceChanges = {
    create: [],
    delete: [],
    update: [],
};

const ABOUT_PRICE = [
    'ends_at',
    'rules',
    'starts_at',
    'status',
    'type',
] as const;

const NEW_LIST: OfferList = {
    endsAt: null,
    hasRules: false,
    id: null,
    startsAt: null,
    status: PriceListStatus.DRAFT,
    title: '',
    type: PriceListType.SALE,
};

function toMoment(text: string | null): Date | null {
    return text === null ? null : new Date(text);
}

function wholeCents(amount: number): Cents | null {
    try {
        return toCents(amount);
    } catch {
        return null;
    }
}

export function withListChange(
    before: OfferList,
    { ends_at, rules, starts_at, status, title, type }: AdminUpdatePriceListType,
): OfferList {
    return {
        endsAt: ends_at === undefined ? before.endsAt : toMoment(ends_at),
        hasRules:
            rules === undefined
                ? before.hasRules
                : Object.values(rules).some((values) => values.length > 0),
        id: before.id,
        startsAt:
            starts_at === undefined ? before.startsAt : toMoment(starts_at),
        status: status ?? before.status,
        title: title ?? before.title,
        type: type ?? before.type,
    };
}

function hasLimits({
    max_quantity,
    min_quantity,
    rules,
}: Pick<
    AdminCreatePriceListPriceType,
    'max_quantity' | 'min_quantity' | 'rules'
>): boolean {
    return (
        (max_quantity ?? null) !== null ||
        (min_quantity ?? null) !== null ||
        Object.keys(rules ?? {}).length > 0
    );
}

export function withPriceChanges(
    before: readonly OfferPrice[],
    { create, delete: removed, update }: OfferPriceChanges,
): OfferPrice[] {
    const kept = before
        .filter(({ id }) => id === null || !removed.includes(id))
        .map((price) => {
            const change = update.find(({ id }) => id === price.id);
            return change
                ? {
                      ...price,
                      cents:
                          change.amount === undefined
                              ? price.cents
                              : wholeCents(change.amount),
                      currency: change.currency_code ?? price.currency,
                      hasLimits: hasLimits(change),
                      variantId: change.variant_id,
                  }
                : price;
        });
    return [
        ...kept,
        ...create.map((price) => ({
            cents: wholeCents(price.amount),
            currency: price.currency_code,
            hasLimits: hasLimits(price),
            id: null,
            variantId: price.variant_id,
        })),
    ];
}

function isAboutPrice({ list, listId, prices }: SetOfferInput): boolean {
    return (
        listId === null ||
        ABOUT_PRICE.some((field) => list[field] !== undefined) ||
        prices.create.length + prices.update.length > 0
    );
}

async function readBefore(
    scope: MedusaContainer,
    listId: string | null,
): Promise<{ list: OfferList; prices: readonly StoredOffer[] }> {
    if (listId === null) {
        return { list: NEW_LIST, prices: [] };
    }
    const [[list], prices] = await Promise.all([
        readOfferLists(scope, listId),
        readOffersInLists(scope, [listId]),
    ]);
    if (!list) {
        throw new MedusaError(
            MedusaError.Types.NOT_FOUND,
            'Deze aanbieding bestaat niet meer.',
        );
    }
    return { list, prices };
}

const planOffer = createStep(
    'plan-offer',
    async (input: SetOfferInput, { container }) => {
        const before = await readBefore(container, input.listId);
        const { seen } = input;
        if (seen !== undefined) {
            const offer = before.prices.find(({ id }) => id === seen.priceId);
            refuseOtherState(
                offer === undefined ? '' : savedStateOfOffer(offer),
                seen.state,
            );
        }
        const known = new Set(before.prices.map(({ id }) => id));
        const prices = {
            create: [...input.prices.create],
            delete: input.prices.delete.filter((id) => known.has(id)),
            update: input.prices.update.filter(({ id }) => known.has(id)),
        };
        const after = {
            list: withListChange(before.list, input.list),
            prices: withPriceChanges(before.prices, prices),
        };
        const variantIds = [
            ...new Set(
                [...before.prices, ...after.prices].map(
                    ({ variantId }) => variantId,
                ),
            ),
        ];
        if (isAboutPrice(input)) {
            await requireOffer(
                container,
                after.list,
                after.prices,
                new Date(),
            );
        }
        const dishes = await readDishesOfVariants(container, variantIds);
        return new StepResponse({
            dishIds: [...dishes.values()].map(({ id }) => id),
            prices,
            variantIds,
        });
    },
);

export const setOffer = createWorkflow('set-offer', (input: SetOfferInput) =>
    withCatalogueLock(() => {
        const plan = planOffer(input);
        const made = when(
            'new-offer',
            { input },
            (data) => data.input.listId === null,
        ).then(() =>
            createPriceListsWorkflow.runAsStep({
                input: transform({ input, plan }, (data) => ({
                    price_lists_data: [
                        {
                            ...data.input.list,
                            description: data.input.list.description ?? '',
                            prices: data.plan.prices.create,
                            title: data.input.list.title ?? '',
                        },
                    ],
                })),
            }),
        );
        const listId = transform(
            { input, made },
            (data): string => data.input.listId ?? data.made?.[0]?.id ?? '',
        );
        when(
            'offer-list-changed',
            { input },
            (data) =>
                data.input.listId !== null &&
                Object.keys(data.input.list).length > 0,
        ).then(() => {
            updatePriceListsWorkflow.runAsStep({
                input: transform({ input, listId }, (data) => ({
                    price_lists_data: [
                        { ...data.input.list, id: data.listId },
                    ],
                })),
            });
        });
        const written = when(
            'offer-prices-changed',
            { input, plan },
            (data) =>
                data.input.listId !== null &&
                Object.values(data.plan.prices).some(
                    (rows) => rows.length > 0,
                ),
        ).then(() =>
            batchPriceListPricesWorkflow.runAsStep({
                input: transform({ listId, plan }, (data) => ({
                    data: { ...data.plan.prices, id: data.listId },
                })),
            }),
        );
        when(
            'offer-has-dishes',
            { plan },
            (data) => data.plan.variantIds.length > 0,
        ).then(() => {
            writePriceChange(
                transform({ plan }, (data) => ({
                    variantIds: data.plan.variantIds,
                })),
            );
        });
        logAction(
            transform({ input, listId, plan }, (data) => ({
                action: StaffAction.CatalogueEdit,
                channel: data.input.channel,
                details: {
                    fields: Object.keys(data.input.list),
                    items: data.plan.dishIds,
                    work: CatalogueWork.SetOffer,
                },
                key: data.input.key,
                person: data.input.actor,
                result: ActionResult.Done,
                subject: data.listId,
            })),
        );
        return new WorkflowResponse(
            transform(
                { listId, written },
                (data): OfferWritten => ({
                    createdPriceIds: (data.written?.created ?? []).map(
                        ({ id }) => id,
                    ),
                    listId: data.listId,
                    updatedPriceIds: (data.written?.updated ?? []).map(
                        ({ id }) => id,
                    ),
                }),
            ),
        );
    }),
);
