import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { LinkKind } from '@minomarkt/shared/values/people';
import { RequestBox, SignupState } from '@minomarkt/shared/values/requests';

import { BrevoResult, ContactStanding } from '../../lib/brevo/answers.ts';
import { isNewsletterOn, openBrevo } from '../../lib/brevo/client.ts';
import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';
import { ConsentText, switchAccountsOn } from './account-consent.ts';

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

async function findSignup(scope: MedusaContainer, id: string) {
    const [signup] = await peopleOf(scope).listNewsletterSignups(
        { id },
        { take: 1 },
    );
    return signup ?? null;
}

async function leftInbox(
    scope: MedusaContainer,
    requestId: string | null,
): Promise<boolean> {
    if (requestId === null) {
        return false;
    }
    const [request] = await scope
        .resolve<RequestsService>(REQUESTS_MODULE)
        .listFormRequests(
            { box: RequestBox.Active, id: requestId },
            { select: ['id'], take: 1 },
        );
    return request === undefined;
}

async function putOnList(email: string): Promise<boolean> {
    const brevo = (await isNewsletterOn()) ? await openBrevo() : null;
    if (brevo === null) {
        return false;
    }
    const { result } = await brevo.addToList({ email });
    if (result === BrevoResult.Accepted) {
        return true;
    }
    const standing = await brevo.readStanding(email);
    return standing.ok && standing.value === ContactStanding.Subscribed;
}

async function finish(
    scope: MedusaContainer,
    id: string,
): Promise<SignupState> {
    const signup = await findSignup(scope, id);
    if (
        signup === null ||
        signup.contact === null ||
        signup.state === SignupState.Cancelled
    ) {
        return SignupState.Cancelled;
    }
    if (signup.state === SignupState.Accepted) {
        return SignupState.Accepted;
    }
    if (await leftInbox(scope, signup.request_id)) {
        return SignupState.Cancelled;
    }
    if (!(await putOnList(signup.contact))) {
        return SignupState.Pending;
    }
    const now = new Date();
    await switchAccountsOn(
        scope,
        { email: signup.contact, emailKey: signup.email_key },
        { at: now, text: ConsentText.Link },
    );
    await peopleOf(scope).updateNewsletterSignups({
        consent_at: now,
        consent_text: ConsentText.Link,
        id,
        next_attempt_at: null,
        state: SignupState.Accepted,
    });
    return SignupState.Accepted;
}

export async function confirmByCode(
    scope: MedusaContainer,
    code: string,
): Promise<SignupState> {
    const { subject } = await peopleOf(scope).useLink({
        code,
        kind: LinkKind.Newsletter,
    });
    const signup =
        subject === null ? null : await findSignup(scope, subject);
    return signup === null
        ? SignupState.Cancelled
        : underSmallLock(scope, SmallLock.newsletter(signup.email_key), () =>
              finish(scope, signup.id),
          );
}

const confirmSignupStep = createStep(
    { maxRetries: 0, name: 'confirm-newsletter-signup' },
    async ({ code }: CodeInput, { container }) => {
        const answer: NewsletterAnswer = {
            state: await confirmByCode(container, code),
        };
        return new StepResponse(answer);
    },
);

export const confirmSignup = createWorkflow(
    'confirm-signup',
    (input: WorkflowData<CodeInput>) =>
        new WorkflowResponse(confirmSignupStep(input)),
);
