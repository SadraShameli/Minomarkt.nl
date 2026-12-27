import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';

import { withCatalogueLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';

import { softDeleteTerm } from './join-terms.ts';
import { readTerm } from './read/read-terms.ts';
import {
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    runAsStaff,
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
            logCatalogue(CatalogueWork.RemoveTerm, input, {
                subject: input.termId,
            });
            return new WorkflowResponse(null);
        }),
);

export async function startRemovingTerm(
    scope: MedusaContainer,
    person: StaffPerson,
    termId: string,
): Promise<void> {
    await runAsStaff(scope, person, { subject: termId }, (act) =>
        removeTerm(scope).run({ input: { ...act, termId } }),
    );
}
