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
import { logAction } from '../access/log-action.ts';
import { softDeleteTerm } from './join-terms.ts';
import { readTerm } from './read/read-terms.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
} from './staff-work.ts';

export interface RemoveTermInput extends CatalogueAct {
    readonly termId: string;
}

const checkTermUnused = createStep(
    'check-term-unused',
    async ({ termId }: { termId: string }, { container }) => {
        const { choices, dishes } = await readTerm(container, termId);
        const by = [...dishes, ...choices].map(({ id, name }) => ({
            id,
            name,
        }));
        if (by.length > 0) {
            throwProblem(ProblemCode.StillUsed, { by });
        }
        return new StepResponse(null);
    },
);

export const removeTerm = createWorkflow(
    'remove-term',
    (input: RemoveTermInput) =>
        withCatalogueLock(() => {
            checkTermUnused({ termId: input.termId });
            softDeleteTerm({ termId: input.termId });
            logAction(
                transform({ input }, (data) => ({
                    action: StaffAction.CatalogueEdit,
                    channel: data.input.channel,
                    details: { work: CatalogueWork.RemoveTerm },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: data.input.termId,
                })),
            );
            return new WorkflowResponse(null);
        }),
);

export async function startRemovingTerm(
    scope: MedusaContainer,
    person: StaffPerson,
    termId: string,
): Promise<void> {
    await asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: termId },
        (act) => removeTerm(scope).run({ input: { ...act, termId } }),
    );
}
