import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateCustomersWorkflow } from '@medusajs/medusa/core-flows';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import type { DetailsInput } from '@minomarkt/shared/shapes/account';
import type { ActorKind } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../lib/problem.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

export interface SaveDetailsInput {
    readonly actor: {
        readonly customerId: string;
        readonly kind: typeof ActorKind.Customer;
    };
    readonly details: DetailsInput;
}

const checkDetailsStep = createStep(
    'check-details',
    async (details: DetailsInput) => {
        const missing = Object.entries(details)
            .filter(([, value]) => value === '')
            .map(([field]) => ({ fault: DetailFault.Required, field }));
        return missing.length > 0
            ? throwProblem(ProblemCode.DetailsMissing, { fields: missing })
            : new StepResponse(undefined);
    },
);

const saveDisplayNameStep = createStep(
    'save-display-name',
    async (
        { actor: { customerId }, details }: SaveDetailsInput,
        { container },
    ) => {
        const before = await container
            .resolve<PeopleService>(PEOPLE_MODULE)
            .changeProfile(customerId, { display_name: details.displayName });
        return new StepResponse(undefined, {
            customerId,
            displayName: before.display_name,
        });
    },
    async (undo, { container }) => {
        if (undo) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .changeProfile(undo.customerId, {
                    display_name: undo.displayName,
                });
        }
    },
);

export const saveDetails = createWorkflow(
    'save-details',
    (input: WorkflowData<SaveDetailsInput>) => {
        checkDetailsStep(input.details);
        updateCustomersWorkflow.runAsStep({
            input: transform({ input }, ({ input: { actor, details } }) => ({
                selector: { id: actor.customerId },
                update: {
                    first_name: details.firstName,
                    last_name: details.lastName,
                },
            })),
        });
        saveDisplayNameStep(input);
        return new WorkflowResponse(input.actor.customerId);
    },
);
