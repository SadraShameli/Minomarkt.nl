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

import { readEnvironment } from '~/environment';
import { describeError } from '~/lib/describe-error';

import { logAction } from '../access/log-action.ts';

const LONGEST_ANSWER_MS = 5000;

const Cache = {
    Site: 'site',
} as const;

type Cache = (typeof Cache)[keyof typeof Cache];

export interface Refreshed {
    readonly emptied: readonly Cache[];
    readonly unanswered: readonly Cache[];
}

export interface SystemActInput {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly key: string;
}

async function emptySite(scope: MedusaContainer): Promise<boolean> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    try {
        const answer = await fetch(new URL('/internal/refresh', SITE_URL), {
            body: JSON.stringify({ all: true }),
            headers: {
                'content-type': 'application/json',
                'x-site-key': SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        });
        if (!answer.ok) {
            throw Object.assign(new Error('The site was not refreshed'), {
                status: answer.status,
            });
        }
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
            emptied: isEmptied ? [Cache.Site] : [],
            unanswered: isEmptied ? [] : [Cache.Site],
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
