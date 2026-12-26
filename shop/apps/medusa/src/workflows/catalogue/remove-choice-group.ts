import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withCatalogueLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { logAction } from '../access/log-action.ts';
import { checkRemovedChoices } from './choice-group-rules.ts';
import { dropVariants } from './drop-variants.ts';
import { ownVariantsOfChoices } from './plan-choice-group.ts';
import {
    readDishesOfGroup,
    readKnownGroups,
    readStoredGroup,
} from './read/read-choice-groups.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
} from './staff-work.ts';

export interface RemoveChoiceGroupInput extends CatalogueAct {
    readonly groupId: string;
}

const checkUnused = createStep(
    'check-group-unused',
    async ({ groupId }: { groupId: string }, { container }) => {
        const { choices } = await readStoredGroup(container, groupId);
        const dishes = await readDishesOfGroup(container, groupId);
        if (dishes.length > 0) {
            throwProblem(ProblemCode.StillUsed, { by: dishes });
        }
        const choiceIds = choices.map(({ id }) => id);
        checkRemovedChoices(
            groupId,
            choiceIds,
            await readKnownGroups(container),
        );
        return new StepResponse({
            variantIds: [
                ...choices.map(({ variant_id }) => variant_id),
                ...(await ownVariantsOfChoices(container, choiceIds)),
            ],
        });
    },
);

const softDeleteGroup = createStep(
    'soft-delete-choice-group',
    async ({ groupId }: { groupId: string }, { container }) => {
        await container
            .resolve<ChoicesService>(CHOICES_MODULE)
            .softDeleteChoiceGroups([groupId]);
        return new StepResponse(null, groupId);
    },
    async (groupId, { container }) => {
        if (groupId) {
            await container
                .resolve<ChoicesService>(CHOICES_MODULE)
                .restoreChoiceGroups([groupId]);
        }
    },
);

export const removeChoiceGroup = createWorkflow(
    'remove-choice-group',
    (input: RemoveChoiceGroupInput) =>
        withCatalogueLock(() => {
            const unused = checkUnused({ groupId: input.groupId });
            softDeleteGroup({ groupId: input.groupId });
            dropVariants(unused);
            logAction(
                transform({ input }, (data) => ({
                    action: StaffAction.CatalogueEdit,
                    channel: data.input.channel,
                    details: { work: CatalogueWork.RemoveGroup },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: data.input.groupId,
                })),
            );
            return new WorkflowResponse(null);
        }),
);

export async function startRemovingGroup(
    scope: MedusaContainer,
    person: StaffPerson,
    groupId: string,
): Promise<void> {
    await asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: groupId },
        (act) => removeChoiceGroup(scope).run({ input: { ...act, groupId } }),
    );
}
