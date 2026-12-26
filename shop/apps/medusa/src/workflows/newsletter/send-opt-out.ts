import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { BrevoResult } from '../../lib/brevo/answers.ts';
import { openBrevo } from '../../lib/brevo/client.ts';
import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import type { SentCopy } from '../../lib/outside-copy.ts';
import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';

async function readAddress(
    scope: MedusaContainer,
    customerId: string,
): Promise<string | null> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ id: customerId }, { select: ['email'], take: 1 });
    return customer?.email?.trim().toLowerCase() || null;
}

async function wantsNewsletter(
    scope: MedusaContainer,
    customerId: string,
): Promise<boolean> {
    const [profile] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            { customer_id: customerId },
            { select: ['newsletter_consent'], take: 1 },
        );
    return profile?.newsletter_consent ?? false;
}

export async function sendOptOut(
    scope: MedusaContainer,
    customerId: string,
): Promise<SentCopy | null> {
    const email = await readAddress(scope, customerId);
    const { emailKey } = personKeys({ email });
    if (email === null || emailKey === undefined) {
        return null;
    }
    return underSmallLock(
        scope,
        SmallLock.newsletter(emailKey),
        async () => {
            if (await wantsNewsletter(scope, customerId)) {
                return null;
            }
            const brevo = await openBrevo();
            if (brevo === null) {
                throw new Error('Brevo has no key or list');
            }
            const { result, status } = await brevo.removeFromList(email);
            if (result !== BrevoResult.Accepted) {
                throw Object.assign(
                    new Error('Brevo did not take the opt-out'),
                    status === null ? {} : { status },
                );
            }
            return { fingerprint: null };
        },
    );
}

export async function alertAboutOptOut(
    scope: MedusaContainer,
    customerId: string,
): Promise<void> {
    const email = await readAddress(scope, customerId);
    if (email === null || (await wantsNewsletter(scope, customerId))) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.OptOutFailed,
            subject: {
                event: dayOf(new Date()),
                id: customerId,
                type: 'customer',
            },
            values: { customerId, email },
        },
    });
}
