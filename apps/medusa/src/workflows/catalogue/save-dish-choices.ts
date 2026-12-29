import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createProductVariantsWorkflow } from '@medusajs/medusa/core-flows';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { allInOrder } from '~/lib/do-each';
import { withCatalogueLock } from '~/lib/locks';
import { logAction } from '~/workflows/access/log-action';

import { requireSubject } from './dish-variant';
import { dropVariants } from './drop-variants';
import { planDishChoices, withNewVariants } from './plan-dish-choices';
import { stateOfChoices } from './read/read-dish-choices';
import { DishChoicesInput } from './schemas';
import { type CatalogueAct, runAsStaff, staffIdOf } from './staff-work';
import { refuseOtherState } from './state-of';
import { writeVariantStock } from './variant-stock';
import { readDishChoiceRows, writeDishChoices } from './write-dish-choices';
import { writeVersion } from './write-version';

export const SaveDishChoicesBody = DishChoicesInput.extend({
    state: z.string().min(1),
});
export type SaveDishChoicesBody = z.infer<typeof SaveDishChoicesBody>;

export interface SaveDishChoicesInput extends CatalogueAct {
    readonly productId: string;
    readonly state: string;
    readonly wanted: DishChoicesInput;
}

export interface SavedDishChoices {
    readonly choiceIds: readonly string[];
    readonly groupIds: readonly string[];
}

const planStep = createStep(
    'plan-dish-choices',
    async (
        { actor, productId, state, wanted }: SaveDishChoicesInput,
        { container },
    ) => {
        const [, before] = await allInOrder([
            requireSubject(container, productId, VersionSubject.Dish),
            readDishChoiceRows(container, productId),
        ]);
        refuseOtherState(stateOfChoices(before), state);
        return new StepResponse(
            await planDishChoices(container, {
                before,
                person: staffIdOf(actor),
                productId,
                wanted,
            }),
        );
    },
);

export const saveDishChoices = createWorkflow(
    'save-dish-choices',
    (input: SaveDishChoicesInput) =>
        withCatalogueLock(() => {
            const plan = planStep(input);
            const variantIds = when(
                'own-stock-added',
                { plan },
                (data) => data.plan.newVariants.length > 0,
            ).then(() => {
                const made = createProductVariantsWorkflow.runAsStep({
                    input: { product_variants: plan.newVariants },
                });
                return transform({ made }, (data) =>
                    data.made.map(({ id }) => id),
                );
            });
            const rows = transform({ plan, variantIds }, (data) =>
                withNewVariants(data.plan, data.variantIds ?? []),
            );
            writeDishChoices({ productId: input.productId, rows });
            writeVariantStock(
                transform({ plan, rows }, (data) => ({
                    wishes: data.plan.stock.map(
                        ({ choiceId, name, seen, stock }) => ({
                            name,
                            seen,
                            stock,
                            variantId:
                                data.rows.choices.find(
                                    ({ choice_id }) => choice_id === choiceId,
                                )?.variant_id ?? '',
                        }),
                    ),
                })),
            );
            dropVariants(
                transform({ plan }, (data) => ({
                    variantIds: data.plan.droppedVariantIds,
                })),
            );
            writeVersion(
                transform({ input }, (data) => ({
                    person: staffIdOf(data.input.actor),
                    productIds: [data.input.productId],
                })),
            );
            const saved = transform({ plan }, (data): SavedDishChoices => ({
                choiceIds: data.plan.changedChoiceIds,
                groupIds: data.plan.changedGroupIds,
            }));
            when(
                'choices-changed',
                { saved },
                ({ saved: { choiceIds, groupIds } }) =>
                    choiceIds.length > 0 || groupIds.length > 0,
            ).then(() => {
                logAction(
                    transform({ input, saved }, (data) => ({
                        action: StaffAction.DishChoice,
                        channel: data.input.channel,
                        details: {
                            choices: [...data.saved.choiceIds],
                            groups: [...data.saved.groupIds],
                        },
                        key: data.input.key,
                        person: data.input.actor,
                        result: ActionResult.Done,
                        subject: data.input.productId,
                    })),
                );
            });
            return new WorkflowResponse(saved);
        }),
);

export function startSavingDishChoices(
    scope: MedusaContainer,
    person: StaffPerson,
    productId: string,
    { state, ...wanted }: SaveDishChoicesBody,
): Promise<SavedDishChoices> {
    return runAsStaff(
        scope,
        person,
        { action: StaffAction.DishChoice, subject: productId },
        (act) =>
            saveDishChoices(scope).run({
                input: { ...act, productId, state, wanted },
            }),
    );
}
