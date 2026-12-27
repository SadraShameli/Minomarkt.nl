import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { ActorKind, type Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import {
    releaseAtLettermint,
    ReleaseResult,
} from '~/modules/lettermint/service';
import { logAction, type LogActionInput } from '~/workflows/access/log-action';

import { endBlocks, putBlocksBack } from './blocked-addresses';

const WORK = 'release-address';

export interface ReleaseAddressInput {
    readonly action:
        typeof StaffAction.CustomerCorrect | typeof StaffAction.StaffChange;
    readonly actor: Actor;
    readonly channel: Channel;
    readonly email: string;
    readonly key: string;
    readonly subject: string;
}

const releaseStep = createStep(
    'release-address',
    async ({ actor, email }: ReleaseAddressInput, { container }) => {
        if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        const result = await releaseAtLettermint(email);
        const ids =
            result === ReleaseResult.InReview
                ? []
                : await endBlocks(container, {
                      email,
                      releasedBy: actor.staffId,
                      until: new Date(),
                  });
        return new StepResponse(result, ids);
    },
    async (ids, { container }) => {
        if (ids && ids.length > 0) {
            await putBlocksBack(container, ids);
        }
    },
);

export const releaseAddress = createWorkflow(
    'release-address',
    (input: WorkflowData<ReleaseAddressInput>) => {
        const result = releaseStep(input);
        logAction(
            transform({ input, result }, ({ input: asked }): LogActionInput => {
                const line = {
                    channel: asked.channel,
                    details: { work: WORK },
                    key: asked.key,
                    person: asked.actor,
                    result: ActionResult.Done,
                    subject: asked.subject,
                };
                return asked.action === StaffAction.StaffChange
                    ? { ...line, action: StaffAction.StaffChange }
                    : { ...line, action: StaffAction.CustomerCorrect };
            }),
        );
        return new WorkflowResponse(result);
    },
);
