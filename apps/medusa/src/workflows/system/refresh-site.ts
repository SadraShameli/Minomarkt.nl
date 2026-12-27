import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { tellSite } from '~/lib/ask-site';
import { describeError } from '~/lib/describe-error';
import { logAction } from '~/workflows/access/log-action';

const SITE = ['site'] as const;

export interface Refreshed {
    readonly emptied: readonly string[];
    readonly unanswered: readonly string[];
}

export interface SystemActInput {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly key: string;
}

async function emptySite(scope: MedusaContainer): Promise<boolean> {
    try {
        await tellSite('/internal/refresh', { all: true });
        return true;
    } catch (error) {
        scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .error(`The site was not refreshed: ${describeError(error)}`);
        return false;
    }
}

const emptyCachesStep = createStep(
    'empty-caches',
    async (_: SystemActInput, { container }) => {
        const isEmptied = await emptySite(container);
        return new StepResponse<Refreshed>({
            emptied: isEmptied ? SITE : [],
            unanswered: isEmptied ? [] : SITE,
        });
    },
);

export const refreshSite = createWorkflow(
    'refresh-site',
    (input: WorkflowData<SystemActInput>) => {
        const refreshed = emptyCachesStep(input);
        logAction(
            transform(
                { input, refreshed },
                ({
                    input: { actor, channel, key },
                    refreshed: { emptied, unanswered },
                }) => ({
                    action: StaffAction.SystemRefresh,
                    channel,
                    details: {
                        emptied: emptied.length,
                        unanswered: unanswered.length,
                    },
                    key,
                    person: actor,
                    result:
                        unanswered.length === 0
                            ? ActionResult.Done
                            : ActionResult.Failed,
                    subject: null,
                }),
            ),
        );
        return new WorkflowResponse(refreshed);
    },
);
