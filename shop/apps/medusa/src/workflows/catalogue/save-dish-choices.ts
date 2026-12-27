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

import { withCatalogueLock } from '../../lib/locks.ts';
import { logAction } from '../access/log-action.ts';
import { requireSubject } from './dish-variant.ts';
import { dropVariants } from './drop-variants.ts';
import { addOptionValues } from './option-values.ts';
import { planDishChoices, withNewVariants } from './plan-dish-choices.ts';
import { stateOfChoices } from './read/read-dish-choices.ts';
import { DishChoicesInput } from './schemas.ts';
import { asStaff, type CatalogueAct, staffIdOf } from './staff-work.ts';
import { refuseOtherState } from './state-of.ts';
import { writeVariantStock } from './variant-stock.ts';
import { readDishChoiceRows, writeDishChoices } from './write-dish-choices.ts';
import { writeVersion } from './write-version.ts';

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
        await requireSubject(container, productId, VersionSubject.Dish);
        const before = await readDishChoiceRows(container, productId);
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
                addOptionValues({
                    optionId: plan.optionId,
                    productId: input.productId,
                    values: plan.newVariantFor,
                });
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
            const saved = transform(
                { plan },
                (data): SavedDishChoices => ({
                    choiceIds: data.plan.changedChoiceIds,
                    groupIds: data.plan.changedGroupIds,
                }),
            );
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
    return asStaff(
        scope,
        person,
        { action: StaffAction.DishChoice, subject: productId },
        async (act) => {
            const { result } = await saveDishChoices(scope).run({
                input: { ...act, productId, state, wanted },
            });
            return result;
        },
    );
}
