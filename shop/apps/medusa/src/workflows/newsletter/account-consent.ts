import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

export const ConsentText = {
    Account: 'Nieuwsbrief aangezet bij de voorkeuren van het account',
    Link: 'Bevestig je aanmelding voor onze nieuwsbrief',
} as const;

export type ConsentText = (typeof ConsentText)[keyof typeof ConsentText];

export interface Consent {
    readonly at: Date;
    readonly text: ConsentText;
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

export async function findCustomers(
    scope: MedusaContainer,
    email: string,
): Promise<string[]> {
    const customers = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers({ email, has_account: true }, { select: ['id'] });
    return customers.map(({ id }) => id);
}

export async function saveConsent(
    scope: MedusaContainer,
    customerId: string,
    consent: Consent | null,
): Promise<void> {
    const people = peopleOf(scope);
    const values = {
        newsletter_consent: consent !== null,
        newsletter_consent_at: consent?.at ?? null,
        newsletter_consent_text: consent?.text ?? null,
    };
    const [profile] = await people.listCustomerProfiles(
        { customer_id: customerId },
        { select: ['id'], take: 1 },
    );
    if (profile) {
        await people.updateCustomerProfiles({ ...values, id: profile.id });
    } else if (consent !== null) {
        await people.createCustomerProfiles({
            ...values,
            customer_id: customerId,
        });
    }
}

export async function switchAccountsOn(
    scope: MedusaContainer,
    { email, emailKey }: { readonly email: string; readonly emailKey: string },
    consent: Consent,
): Promise<void> {
    for (const customerId of await findCustomers(scope, email)) {
        await saveConsent(scope, customerId, consent);
    }
    const people = peopleOf(scope);
    const refusals = await people.listMessageRefusals(
        { email_key: emailKey, kind: RefusalKind.Newsletter },
        { select: ['id'] },
    );
    await people.deleteMessageRefusals(refusals.map(({ id }) => id));
}
