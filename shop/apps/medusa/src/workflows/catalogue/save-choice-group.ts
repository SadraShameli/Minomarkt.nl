import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createProductVariantsWorkflow,
    createRemoteLinkStep,
    dismissRemoteLinkStep,
    updateProductVariantsWorkflow,
} from '@medusajs/medusa/core-flows';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '../../lib/locks.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoiceGroup } from '../../modules/choices/models/choice-group.ts';
import type { Choice } from '../../modules/choices/models/choice.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { logAction } from '../access/log-action.ts';
import { dishesWithGroups } from './affected-dishes.ts';
import { dropVariants } from './drop-variants.ts';
import { addOptionValues } from './option-values.ts';
import {
    type ChoiceGroupPlan,
    type ChoiceRowPlan,
    planChoiceGroup,
} from './plan-choice-group.ts';
import { ChoiceGroupInput } from './schemas.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    staffIdOf,
} from './staff-work.ts';
import { tellDishesChanged } from './tell-dishes.ts';
import { writeVariantStock } from './variant-stock.ts';

export const SaveChoiceGroupBody = z.strictObject({
    group: ChoiceGroupInput,
    state: z.string().min(1),
});
export type SaveChoiceGroupBody = z.infer<typeof SaveChoiceGroupBody>;

export interface SaveChoiceGroupInput extends CatalogueAct {
    readonly groupId: string | null;
    readonly state: string | null;
    readonly wanted: ChoiceGroupInput;
}

export interface SavedChoiceGroup {
    readonly fields: readonly string[];
    readonly groupId: string;
}

interface WriteGroup {
    readonly plan: Pick<
        ChoiceGroupPlan,
        'choices' | 'group' | 'isNew' | 'newChoiceIds' | 'removedIds'
    >;
    readonly variantIds: readonly string[];
}

const planStep = createStep(
    'plan-choice-group',
    async (
        { actor, groupId, state, wanted }: SaveChoiceGroupInput,
        { container },
    ) =>
        new StepResponse(
            await planChoiceGroup(container, {
                groupId,
                person: staffIdOf(actor),
                state,
                wanted,
            }),
        ),
);

function withoutDates<Row extends { created_at: unknown }>({
    created_at,
    ...row
}: Row): Omit<Row, 'created_at'> {
    return row;
}

function oldChoice(
    row: InferTypeOf<typeof Choice>,
): Partial<InferTypeOf<typeof Choice>> {
    const { deleted_at, dishes, group, updated_at, ...kept } = row;
    return withoutDates(kept);
}

function oldGroup(
    row: InferTypeOf<typeof ChoiceGroup>,
): Partial<InferTypeOf<typeof ChoiceGroup>> {
    const { choices, deleted_at, dishes, updated_at, ...kept } = row;
    return withoutDates(kept);
}

function toChoiceRow(groupId: string, row: ChoiceRowPlan, variantId: string) {
    const { id, label, position, preselected, short_text, state } = row;
    return {
        ...state,
        group_id: groupId,
        id,
        label,
        position,
        preselected,
        short_text,
        variant_id: variantId,
    };
}

async function putGroupBack(
    service: ChoicesService,
    { group, isNew, newChoiceIds, removedIds }: WriteGroup['plan'],
    before: {
        readonly choices: InferTypeOf<typeof Choice>[];
        readonly group: InferTypeOf<typeof ChoiceGroup> | null;
    },
): Promise<void> {
    await service.deleteChoices([...newChoiceIds]);
    if (isNew) {
        await service.deleteChoiceGroups([group.id]);
        return;
    }
    if (removedIds.length > 0) {
        await service.restoreChoices([...removedIds]);
    }
    if (before.group) {
        await service.updateChoiceGroups(oldGroup(before.group));
    }
    await service.updateChoices(before.choices.map(oldChoice));
}

const writeGroupStep = createStep(
    'write-choice-group',
    async ({ plan, variantIds }: WriteGroup, { container }) => {
        const service = container.resolve<ChoicesService>(CHOICES_MODULE);
        const { choices, group, isNew, newChoiceIds, removedIds } = plan;
        const [stored = null] = await service.listChoiceGroups({
            id: group.id,
        });
        const before = {
            choices: await service.listChoices({ group_id: group.id }),
            group: stored,
        };
        const rows = choices.map((row) => {
            const variantId =
                row.variant_id ?? variantIds[newChoiceIds.indexOf(row.id)];
            if (!variantId) {
                throw new Error('A choice has no variant for its price.');
            }
            return { isNew: row.isNew, row: toChoiceRow(group.id, row, variantId) };
        });
        try {
            await (isNew
                ? service.createChoiceGroups(group)
                : service.updateChoiceGroups(group));
            await service.updateChoices(
                rows.filter((one) => !one.isNew).map(({ row }) => row),
            );
            await service.createChoices(
                rows.filter((one) => one.isNew).map(({ row }) => row),
            );
            if (removedIds.length > 0) {
                await service.softDeleteChoices([...removedIds]);
            }
        } catch (error) {
            await putGroupBack(service, plan, before);
            throw error;
        }
        return new StepResponse(null, { before, plan });
    },
    async (written, { container }) => {
        if (written) {
            await putGroupBack(
                container.resolve<ChoicesService>(CHOICES_MODULE),
                written.plan,
                written.before,
            );
        }
    },
);

const findDishesStep = createStep(
    'find-dishes-with-group',
    async ({ groupId }: { groupId: string }, { container }) =>
        new StepResponse(await dishesWithGroups(container, [groupId])),
);

export const saveChoiceGroup = createWorkflow(
    'save-choice-group',
    (input: SaveChoiceGroupInput) =>
        withCatalogueLock(() => {
            const plan = planStep(input);
            const variantIds = when(
                'new-choices',
                { plan },
                (data) => data.plan.newVariants.length > 0,
            ).then(() => {
                addOptionValues({
                    optionId: plan.optionId,
                    productId: plan.productId,
                    values: plan.newChoiceIds,
                });
                const made = createProductVariantsWorkflow.runAsStep({
                    input: { product_variants: plan.newVariants },
                });
                return transform({ made }, (data) =>
                    data.made.map(({ id }) => id),
                );
            });
            when(
                'changed-choices',
                { plan },
                (data) => data.plan.variantUpdates.length > 0,
            ).then(() => {
                updateProductVariantsWorkflow.runAsStep({
                    input: { product_variants: plan.variantUpdates },
                });
            });
            writeGroupStep(
                transform({ plan, variantIds }, (data) => ({
                    plan: data.plan,
                    variantIds: data.variantIds ?? [],
                })),
            );
            dismissRemoteLinkStep(plan.removedTerms);
            createRemoteLinkStep(plan.addedTerms);
            writeVariantStock(
                transform({ plan, variantIds }, (data) => ({
                    wishes: data.plan.stock.map(
                        ({ choiceId, name, seen, stock, variantId }) => ({
                            name,
                            seen,
                            stock,
                            variantId:
                                variantId ??
                                data.variantIds?.[
                                    data.plan.newChoiceIds.indexOf(choiceId)
                                ] ??
                                '',
                        }),
                    ),
                })),
            );
            dropVariants(
                transform({ plan }, (data) => ({
                    variantIds: data.plan.droppedVariantIds,
                })),
            );
            const productIds = findDishesStep({ groupId: plan.group.id });
            tellDishesChanged({ productIds });
            when(
                'group-changed',
                { plan },
                (data) => data.plan.fields.length > 0,
            ).then(() => {
                logAction(
                    transform({ input, plan }, (data) => ({
                        action: StaffAction.CatalogueEdit,
                        channel: data.input.channel,
                        details: {
                            fields: [...data.plan.fields],
                            work: CatalogueWork.SaveGroup,
                        },
                        key: data.input.key,
                        person: data.input.actor,
                        result: ActionResult.Done,
                        subject: data.plan.group.id,
                    })),
                );
            });
            return new WorkflowResponse(
                transform(
                    { plan },
                    (data): SavedChoiceGroup => ({
                        fields: data.plan.fields,
                        groupId: data.plan.group.id,
                    }),
                ),
            );
        }),
);

export function startSavingGroup(
    scope: MedusaContainer,
    person: StaffPerson,
    {
        groupId,
        state,
        wanted,
    }: Pick<SaveChoiceGroupInput, 'groupId' | 'state' | 'wanted'>,
): Promise<SavedChoiceGroup> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: groupId },
        async (act) => {
            const { result } = await saveChoiceGroup(scope).run({
                input: { ...act, groupId, state, wanted },
            });
            return result;
        },
    );
}
