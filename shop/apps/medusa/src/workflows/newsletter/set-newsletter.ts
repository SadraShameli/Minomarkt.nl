import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { NewsletterChange } from '@minomarkt/shared/shapes/account';
import { SignupState } from '@minomarkt/shared/values/requests';

import { isReached } from '../../api/limits/count.ts';
import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import brevo, { optOutSubject } from '../../outside-copies/brevo.ts';
import { saveConsent } from './account-consent.ts';
import { cancelSignups } from './end-signups.ts';
import { keepOptOutAddress } from './send-opt-out.ts';
import { sendSignup } from './send-signup.ts';
import { started } from './states.ts';

const EVERYBODY = 'everybody';

export interface SetNewsletterInput {
    readonly customerId: string;
    readonly on: boolean;
}

interface Address {
    readonly email: string;
    readonly emailKey: string;
}

async function readAddress(
    scope: MedusaContainer,
    customerId: string,
): Promise<Address> {
    const customer = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    const email = customer.email?.trim().toLowerCase();
    const { emailKey } = personKeys({ email });
    if (!email || emailKey === undefined) {
        throw new Error(`The customer ${customerId} has no address`);
    }
    return { email, emailKey };
}

export function saveSignup(
    scope: MedusaContainer,
    { email, emailKey }: Address,
    firstAttempt = new Date(),
): Promise<string> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    return underSmallLock(scope, SmallLock.newsletter(emailKey), async () => {
        const values = {
            ...started(firstAttempt),
            contact: email,
            email_key: emailKey,
        };
        const [earlier] = await people.listNewsletterSignups(
            { email_key: emailKey, request_id: null },
            { select: ['id'], take: 1 },
        );
        if (earlier) {
            await people.updateNewsletterSignups({
                ...values,
                id: earlier.id,
            });
            return earlier.id;
        }
        const { id } = await people.createNewsletterSignups(values);
        return id;
    });
}

async function switchOn(
    scope: MedusaContainer,
    address: Address,
): Promise<NewsletterChange> {
    const signupId = await saveSignup(scope, address);
    try {
        const { result: state } = await sendSignup(scope).run({
            input: { signupId },
        });
        if (state === SignupState.Accepted) {
            return NewsletterChange.On;
        }
        if (state === SignupState.Confirming) {
            return NewsletterChange.Invited;
        }
    } catch (error) {
        await cancelSignups(scope, { id: signupId });
        throw error;
    }
    await cancelSignups(scope, { id: signupId });
    const { allowed } = await isReached(
        LimitName.NewsletterInviteTotal,
        EVERYBODY,
    );
    return allowed ? NewsletterChange.Failed : NewsletterChange.Busy;
}

async function switchOff(
    scope: MedusaContainer,
    customerId: string,
    address: Address,
): Promise<null> {
    await saveConsent(scope, customerId, null);
    await cancelSignups(scope, { email_key: address.emailKey });
    const signupId = await keepOptOutAddress(scope, address);
    await sendOutsideCopy(
        scope,
        brevo,
        optOutSubject({ customerId, signupId }),
    );
    return null;
}

const setNewsletterStep = createStep(
    { maxRetries: 0, name: 'set-newsletter' },
    async ({ customerId, on }: SetNewsletterInput, { container }) => {
        const address = await readAddress(container, customerId);
        return new StepResponse<NewsletterChange | null>(
            on
                ? await switchOn(container, address)
                : await switchOff(container, customerId, address),
        );
    },
);

export const setNewsletter = createWorkflow(
    'set-newsletter',
    (input: WorkflowData<SetNewsletterInput>) =>
        new WorkflowResponse(setNewsletterStep(input)),
);
