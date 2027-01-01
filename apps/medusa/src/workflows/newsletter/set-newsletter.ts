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
import type { Locale } from '@minomarkt/shared/values/locale';
import { NewsletterChange } from '@minomarkt/shared/values/people';
import { SignupState } from '@minomarkt/shared/values/requests';

import { isReached } from '~/api/limits/count';
import brevo, { optOutSubject } from '~/integrations/brevo';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { sendOutsideCopy } from '~/lib/outside-copy';
import { personKeys } from '~/lib/person-key';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { saveConsent } from './account-consent';
import { cancelSignups } from './end-signups';
import { keepOptOutAddress } from './send-opt-out';
import { sendSignup } from './send-signup';
import { started } from './states';

const EVERYBODY = 'everybody';

export interface SetNewsletterInput {
    readonly language: Locale;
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
    const customer: { readonly email: string | null } = await scope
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
    language: Locale,
    firstAttempt = new Date(),
): Promise<string> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    return underSmallLock(scope, SmallLock.newsletter(emailKey), async () => {
        const values = {
            ...started(firstAttempt),
            contact: email,
            email_key: emailKey,
            language,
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
    language: Locale,
): Promise<NewsletterChange> {
    const signupId = await saveSignup(scope, address, language);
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
    async (input: SetNewsletterInput, { container }) => {
        const { customerId, language, on } = input;
        const address = await readAddress(container, customerId);
        return new StepResponse<NewsletterChange | null>(
            on
                ? await switchOn(container, address, language)
                : await switchOff(container, customerId, address),
        );
    },
);

export const setNewsletter = createWorkflow(
    'set-newsletter',
    (input: WorkflowData<SetNewsletterInput>) =>
        new WorkflowResponse(setNewsletterStep(input)),
);
