import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';
import { LinkKind, RefusalKind } from '@minomarkt/shared/values/people';
import { RequestBox, SignupState } from '@minomarkt/shared/values/requests';

import { BrevoResult, ContactStanding } from '../../lib/brevo/answers.ts';
import { openBrevo } from '../../lib/brevo/client.ts';
import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { REQUESTS_MODULE } from '../../modules/requests/index.ts';
import type { RequestsService } from '../../modules/requests/service.ts';

const CONSENT_TEXT = 'Bevestig je aanmelding voor onze nieuwsbrief';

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
    const brevo = await openBrevo();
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

async function switchAccountOn(
    scope: MedusaContainer,
    email: string,
    now: Date,
): Promise<void> {
    const people = peopleOf(scope);
    const customers = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ email, has_account: true }, { select: ['id'] });
    for (const { id } of customers) {
        const consent = {
            newsletter_consent: true,
            newsletter_consent_at: now,
            newsletter_consent_text: CONSENT_TEXT,
        };
        const [profile] = await people.listCustomerProfiles(
            { customer_id: id },
            { select: ['id'], take: 1 },
        );
        await (profile
            ? people.updateCustomerProfiles({ ...consent, id: profile.id })
            : people.createCustomerProfiles({ ...consent, customer_id: id }));
    }
}

async function forgetRefusal(
    scope: MedusaContainer,
    emailKey: string,
): Promise<void> {
    const people = peopleOf(scope);
    const refusals = await people.listMessageRefusals(
        { email_key: emailKey, kind: RefusalKind.Newsletter },
        { select: ['id'] },
    );
    await people.deleteMessageRefusals(refusals.map(({ id }) => id));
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
    await switchAccountOn(scope, signup.contact, now);
    await forgetRefusal(scope, signup.email_key);
    await peopleOf(scope).updateNewsletterSignups({
        consent_at: now,
        consent_text: CONSENT_TEXT,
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
