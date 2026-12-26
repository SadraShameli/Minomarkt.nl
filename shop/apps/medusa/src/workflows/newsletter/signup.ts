import { setTimeout as wait } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';
import { captureException } from '@sentry/bun';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';
import { sendSignup } from './send-signup.ts';
import { started } from './states.ts';

const LONGEST_WAIT_MS = 5000;

export interface SignupOfRequest {
    readonly requestId: string;
}

async function readAddress(
    scope: MedusaContainer,
    requestId: string,
): Promise<{ contact: string; emailKey: string }> {
    const [request] = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            {
                box: RequestBox.Active,
                form: FormKind.Newsletter,
                id: requestId,
            },
            { take: 1 },
        );
    const contact = request?.email ?? null;
    const { emailKey } = personKeys({ email: contact });
    if (contact === null || emailKey === undefined) {
        throw new Error(`The request ${requestId} asks for no newsletter`);
    }
    return { contact, emailKey };
}

const saveSignupStep = createStep(
    'save-signup',
    async ({ requestId }: SignupOfRequest, { container }) => {
        const { contact, emailKey } = await readAddress(container, requestId);
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        return underSmallLock(
            container,
            SmallLock.newsletter(emailKey),
            async () => {
                const values = {
                    ...started(new Date()),
                    contact,
                    email_key: emailKey,
                };
                const [earlier] = await people.listNewsletterSignups(
                    { request_id: requestId },
                    { take: 1 },
                );
                if (earlier) {
                    await people.updateNewsletterSignups({
                        ...values,
                        id: earlier.id,
                    });
                    return new StepResponse({ signupId: earlier.id }, null);
                }
                const { id } = await people.createNewsletterSignups({
                    ...values,
                    request_id: requestId,
                });
                return new StepResponse({ signupId: id }, id);
            },
        );
    },
    async (newId, { container }) => {
        if (newId) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deleteNewsletterSignups(newId);
        }
    },
);

export const signup = createWorkflow(
    'signup',
    (input: WorkflowData<SignupOfRequest>) =>
        new WorkflowResponse(saveSignupStep(input)),
);

async function saveAndSend(
    scope: MedusaContainer,
    requestId: string,
): Promise<SignupState> {
    try {
        const { result: saved } = await signup(scope).run({
            input: { requestId },
        });
        const { result: state } = await sendSignup(scope).run({ input: saved });
        return state;
    } catch (fault) {
        captureException(
            new Error(
                `The signup of ${requestId} waits for the job newsletter-signups`,
                { cause: fault },
            ),
        );
        return SignupState.Pending;
    }
}

export function startSignup(
    scope: MedusaContainer,
    requestId: string,
): Promise<SignupState> {
    return Promise.race([
        saveAndSend(scope, requestId),
        wait(LONGEST_WAIT_MS, SignupState.Pending, { ref: false }),
    ]);
}
