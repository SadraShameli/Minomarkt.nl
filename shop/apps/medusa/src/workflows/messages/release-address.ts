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
import {
    ActorKind,
    type Channel,
    Role,
} from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import {
    releaseAtLettermint,
    ReleaseResult,
} from '../../modules/lettermint/service.ts';
import { logAction } from '../access/log-action.ts';
import { endBlocks, putBlocksBack } from './blocked-addresses.ts';

const WORK = 'release-address';

export interface ReleaseAddressInput {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly customerId: string;
    readonly email: string;
    readonly key: string;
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
            transform({ input, result }, ({ input: asked }) => ({
                action: StaffAction.CustomerCorrect,
                channel: asked.channel,
                details: { work: WORK },
                key: asked.key,
                person: asked.actor,
                result: ActionResult.Done,
                subject: asked.customerId,
            })),
        );
        return new WorkflowResponse(result);
    },
);
