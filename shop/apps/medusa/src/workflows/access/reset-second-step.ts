import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ActorKind, type Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { STAFF_MODULE } from '../../modules/staff/index.ts';
import type { StaffService } from '../../modules/staff/service.ts';
import { logAction } from './log-action.ts';

const SWITCHED_OFF = 'disabled';

export interface ResetSecondStepInput {
    readonly channel: Channel;
    readonly key: string;
    readonly person: Actor;
    readonly staffId: string;
}

async function switchOffFactors(
    scope: MedusaContainer,
    userId: string,
): Promise<void> {
    const auth = scope.resolve(Modules.AUTH);
    const identities = await auth.listAuthIdentities(
        { app_metadata: { user_id: userId } },
        { select: ['id'] },
    );
    for (const { id } of identities) {
        const factors = await auth.listAuthMfa({ auth_identity_id: id });
        for (const factor of factors) {
            if (factor.status !== SWITCHED_OFF) {
                await auth.disableAuthMfa({ id: factor.id });
            }
        }
    }
}

export async function resetFor(
    scope: MedusaContainer,
    { person, staffId }: Pick<ResetSecondStepInput, 'person' | 'staffId'>,
): Promise<void> {
    if (person.kind === ActorKind.Staff && person.staffId === staffId) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    const staff = scope.resolve<StaffService>(STAFF_MODULE);
    const [member] = await staff.listStaffMembers(
        { id: staffId, removed_at: null },
        { select: ['id', 'user_id'], take: 1 },
    );
    if (!member?.user_id) {
        throwProblem(ProblemCode.NotFound, {});
    }
    await staff.updateStaffMembers({
        id: staffId,
        sessions_valid_after: new Date(),
    });
    await switchOffFactors(scope, member.user_id);
}

const resetStep = createStep(
    { maxRetries: 2, name: 'reset-second-step-of-member' },
    async (input: ResetSecondStepInput, { container }) => {
        await resetFor(container, input);
        return new StepResponse(undefined);
    },
);

export const resetSecondStep = createWorkflow(
    'reset-second-step',
    (input: ResetSecondStepInput) => {
        resetStep(input);
        const entry = transform(
            { input },
            ({ input: { channel, key, person, staffId } }) => ({
                action: StaffAction.StaffChange,
                channel,
                details: { work: 'second_step' },
                key,
                person,
                result: ActionResult.Done,
                subject: staffId,
            }),
        );
        logAction(entry);
        return new WorkflowResponse(undefined);
    },
);
