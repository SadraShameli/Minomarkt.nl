import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createRemoteLinkStep,
    dismissRemoteLinkStep,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '../../lib/locks.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { logAction } from '../access/log-action.ts';
import { refuseField } from './product-fields.ts';
import { readStoredTerm, readTermUse } from './read/read-terms.ts';
import { dishesWithTerms } from './save-term.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    staffIdOf,
} from './staff-work.ts';
import { tellDishesChanged } from './tell-dishes.ts';
import { writeVersion } from './write-version.ts';

export const JoinTermsBody = z.strictObject({ other: Id });

export interface JoinTermsInput extends CatalogueAct {
    readonly goneId: string;
    readonly termId: string;
}

type LinkedModule = typeof CHOICES_MODULE | typeof Modules.PRODUCT;

function linkTo(
    module: LinkedModule,
    id: string,
    termId: string,
): Record<string, Record<string, string>> {
    return {
        [module]:
            module === CHOICES_MODULE ? { choice_id: id } : { product_id: id },
        [DISH_MODULE]: { dish_term_id: termId },
    };
}

const planJoin = createStep(
    'plan-join-terms',
    async ({ goneId, termId }: JoinTermsInput, { container }) => {
        const [kept, gone] = await Promise.all([
            readStoredTerm(container, termId),
            readStoredTerm(container, goneId),
        ]);
        if (goneId === termId || kept.kind !== gone.kind) {
            refuseField('other');
        }
        const use = await readTermUse(container, [termId, goneId]);
        const idsOf = (id: string, part: 'choices' | 'dishes'): string[] =>
            (use.get(id)?.[part] ?? []).map((one) => one.id);
        const parts = [
            {
                has: idsOf(termId, 'dishes'),
                ids: idsOf(goneId, 'dishes'),
                module: Modules.PRODUCT,
            },
            {
                has: idsOf(termId, 'choices'),
                ids: idsOf(goneId, 'choices'),
                module: CHOICES_MODULE,
            },
        ] as const;
        const dishIds = idsOf(goneId, 'dishes');
        const touchedIds = await dishesWithTerms(container, [goneId]);
        return new StepResponse({
            added: parts.flatMap(({ has, ids, module }) =>
                ids
                    .filter((id) => !has.includes(id))
                    .map((id) => linkTo(module, id, termId)),
            ),
            dishIds,
            moved: {
                id: termId,
                kind: kept.kind,
                newAddress: kept.address,
                oldAddress: gone.address,
            },
            removed: parts.flatMap(({ ids, module }) =>
                ids.map((id) => linkTo(module, id, goneId)),
            ),
            onlyByChoiceIds: touchedIds.filter((id) => !dishIds.includes(id)),
        });
    },
);

const moveAvoidedAllergen = createStep(
    'move-avoided-allergen',
    async ({ goneId, termId }: JoinTermsInput, { container }) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const profiles = await people.listCustomerProfiles(
            { allergens: { $contains: [goneId] } },
            { select: ['id', 'allergens'] },
        );
        const before = profiles.map(({ allergens, id }) => ({
            allergens: allergens ?? [],
            id,
        }));
        await people.updateCustomerProfiles(
            before.map(({ allergens, id }) => ({
                allergens: [
                    ...new Set(
                        allergens.map((one) => (one === goneId ? termId : one)),
                    ),
                ],
                id,
            })),
        );
        return new StepResponse(null, before);
    },
    async (before, { container }) => {
        await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .updateCustomerProfiles(before ?? []);
    },
);

export const softDeleteTerm = createStep(
    'soft-delete-term',
    async ({ termId }: { termId: string }, { container }) => {
        await container
            .resolve<DishService>(DISH_MODULE)
            .softDeleteDishTerms([termId]);
        return new StepResponse(null, termId);
    },
    async (termId, { container }) => {
        if (termId) {
            await container
                .resolve<DishService>(DISH_MODULE)
                .restoreDishTerms([termId]);
        }
    },
);

export const joinTerms = createWorkflow('join-terms', (input: JoinTermsInput) =>
    withCatalogueLock(() => {
        const plan = planJoin(input);
        createRemoteLinkStep(plan.added);
        dismissRemoteLinkStep(plan.removed);
        moveAvoidedAllergen(input);
        softDeleteTerm({ termId: input.goneId });
        writeVersion(
            transform({ input, plan }, (data) => ({
                person: staffIdOf(data.input.actor),
                productIds: data.plan.dishIds,
            })),
        );
        tellDishesChanged({ productIds: plan.onlyByChoiceIds });
        emitEventStep({
            data: plan.moved,
            eventName: ShopEvent.AddressChanged,
        });
        logAction(
            transform({ input }, (data) => ({
                action: StaffAction.CatalogueEdit,
                channel: data.input.channel,
                details: {
                    items: [data.input.goneId],
                    work: CatalogueWork.JoinTerms,
                },
                key: data.input.key,
                person: data.input.actor,
                result: ActionResult.Done,
                subject: data.input.termId,
            })),
        );
        return new WorkflowResponse(null);
    }),
);

export async function startJoiningTerms(
    scope: MedusaContainer,
    person: StaffPerson,
    { goneId, termId }: Pick<JoinTermsInput, 'goneId' | 'termId'>,
): Promise<void> {
    await asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: termId },
        (act) => joinTerms(scope).run({ input: { ...act, goneId, termId } }),
    );
}
