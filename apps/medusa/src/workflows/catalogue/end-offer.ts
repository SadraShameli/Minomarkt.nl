import type { MedusaContainer } from '@medusajs/framework/types';
import { PriceListStatus, PriceListType } from '@medusajs/framework/utils';
import type { WorkflowData } from '@medusajs/framework/workflows-sdk';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    deletePriceListsWorkflow,
    removePriceListPricesWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withCatalogueLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';

import { logAction } from '../access/log-action.ts';
import { readDishVariantId } from './dish-variant.ts';
import {
    isOver,
    readOffer,
    readOfferLists,
    readOffersInLists,
    readOffersOfVariants,
    type StoredOffer,
} from './offer-rows.ts';
import { readDishesOfVariants } from './offer-rules.ts';
import { type CatalogueAct, CatalogueWork } from './staff-work.ts';
import { writePriceChange } from './write-price-change.ts';

export type EndOfferInput = CatalogueAct &
    ({ readonly listId: string } | { readonly priceId: string });

export interface RemovedOffers {
    readonly listIds: string[];
    readonly priceIds: string[];
    readonly variantIds: string[];
}

async function planRemoval(
    scope: MedusaContainer,
    offers: readonly StoredOffer[],
): Promise<RemovedOffers> {
    const listIds = [...new Set(offers.map(({ list }) => list.id))];
    const inLists = await readOffersInLists(scope, listIds);
    const going = new Set(offers.map(({ id }) => id));
    const emptied = listIds.filter((listId) =>
        inLists.every(({ id, list }) => list.id !== listId || going.has(id)),
    );
    return {
        listIds: emptied,
        priceIds: offers
            .filter(({ list }) => !emptied.includes(list.id))
            .map(({ id }) => id),
        variantIds: [...new Set(offers.map(({ variantId }) => variantId))],
    };
}

export async function findEndingOffers(
    scope: MedusaContainer,
    productId: string,
    priceCents: Cents | undefined,
): Promise<StoredOffer[]> {
    if (priceCents === undefined) {
        return [];
    }
    const now = new Date();
    const offers = await readOffersOfVariants(scope, [
        await readDishVariantId(scope, productId),
    ]);
    return offers.filter(
        ({ cents, list }) =>
            list.status === PriceListStatus.ACTIVE &&
            list.type === PriceListType.SALE &&
            !isOver(list, now) &&
            cents >= priceCents,
    );
}

export const planEndingOffers = createStep(
    'plan-ending-offers',
    async (
        {
            priceCents,
            productId,
        }: { priceCents: Cents | undefined; productId: string },
        { container },
    ) =>
        new StepResponse(
            await planRemoval(
                container,
                await findEndingOffers(container, productId, priceCents),
            ),
        ),
);

export function removeOffers(
    plan: RemovedOffers | WorkflowData<RemovedOffers>,
): void {
    when(
        'offer-lists-end',
        { plan },
        (data) => data.plan.listIds.length > 0,
    ).then(() => {
        deletePriceListsWorkflow.runAsStep({
            input: transform({ plan }, (data) => ({ ids: data.plan.listIds })),
        });
    });
    when(
        'offer-prices-end',
        { plan },
        (data) => data.plan.priceIds.length > 0,
    ).then(() => {
        removePriceListPricesWorkflow.runAsStep({
            input: transform({ plan }, (data) => ({
                ids: data.plan.priceIds,
            })),
        });
    });
    when(
        'offers-ended',
        { plan },
        (data) => data.plan.variantIds.length > 0,
    ).then(() => {
        writePriceChange(
            transform({ plan }, (data) => ({
                variantIds: data.plan.variantIds,
            })),
        );
    });
}

const planEndOffer = createStep(
    'plan-end-offer',
    async (input: EndOfferInput, { container }) => {
        if ('priceId' in input) {
            const offer = await readOffer(container, input.priceId);
            const dishes = await readDishesOfVariants(container, [
                offer.variantId,
            ]);
            return new StepResponse({
                dishIds: [...dishes.values()].map(({ id }) => id),
                listId: offer.list.id,
                removed: await planRemoval(container, [offer]),
            });
        }
        const [list] = await readOfferLists(container, input.listId);
        if (!list) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const offers = await readOffersInLists(container, [list.id]);
        const variantIds = offers.map(({ variantId }) => variantId);
        const dishes = await readDishesOfVariants(container, variantIds);
        return new StepResponse({
            dishIds: [...dishes.values()].map(({ id }) => id),
            listId: list.id,
            removed: { listIds: [list.id], priceIds: [], variantIds },
        });
    },
);

export const endOffer = createWorkflow('end-offer', (input: EndOfferInput) =>
    withCatalogueLock(() => {
        const plan = planEndOffer(input);
        removeOffers(plan.removed);
        logAction(
            transform({ input, plan }, (data) => ({
                action: StaffAction.CatalogueEdit,
                channel: data.input.channel,
                details: {
                    items: data.plan.dishIds,
                    work: CatalogueWork.EndOffer,
                },
                key: data.input.key,
                person: data.input.actor,
                result: ActionResult.Done,
                subject: data.plan.listId,
            })),
        );
        return new WorkflowResponse(
            transform({ plan }, (data) => ({ listId: data.plan.listId })),
        );
    }),
);
