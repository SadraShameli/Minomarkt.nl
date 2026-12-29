import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { findCustomers, saveConsent } from './account-consent';
import { cancelSignups } from './end-signups';

export interface OptOutInput {
    readonly emails: readonly string[];
}

async function noteRefusal(
    scope: MedusaContainer,
    emailKey: string,
): Promise<void> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const whose = { email_key: emailKey, kind: RefusalKind.Newsletter };
    const [known] = await people.listMessageRefusals(whose, {
        select: ['id'],
        take: 1,
    });
    if (!known) {
        await people.createMessageRefusals({ ...whose, time: new Date() });
    }
}

async function optOutAddress(
    scope: MedusaContainer,
    address: string,
): Promise<void> {
    const email = address.trim().toLowerCase();
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        return;
    }
    const [customers, [signup]] = await Promise.all([
        findCustomers(scope, email),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listNewsletterSignups(
                { email_key: emailKey },
                { select: ['id'], take: 1 },
            ),
    ]);
    if (customers.length === 0 && !signup) {
        return;
    }
    await cancelSignups(scope, { email_key: emailKey });
    await underSmallLock(scope, SmallLock.newsletter(emailKey), async () => {
        for (const customerId of customers) {
            await saveConsent(scope, customerId, null);
        }
        await noteRefusal(scope, emailKey);
    });
}

const optOutStep = createStep(
    'opt-out-addresses',
    async ({ emails }: OptOutInput, { container }) => {
        for (const email of new Set(emails)) {
            await optOutAddress(container, email);
        }
        return new StepResponse(undefined);
    },
);

export const optOut = createWorkflow(
    'opt-out',
    (input: WorkflowData<OptOutInput>) =>
        new WorkflowResponse(optOutStep(input)),
);
