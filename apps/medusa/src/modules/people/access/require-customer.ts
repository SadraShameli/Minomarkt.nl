import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { emailOf } from '~/lib/email-of';
import { isIssuedAfter, throwUnauthorized } from '~/lib/session';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

import { isEnded } from './ended-session';

const CUSTOMER = 'customer';

export interface SignedInCustomer {
    readonly customerId: string;
    readonly email: string | null;
}

type Answers = WeakMap<MedusaContainer, Promise<SignedInCustomer | null>>;

const answersOf = new WeakMap<AuthContext, Answers>();

async function findCustomer(
    scope: MedusaContainer,
    auth: AuthContext,
): Promise<SignedInCustomer | null> {
    const customerId = auth.actor_id;
    const [hasSignedOut, [customer], [profile]] = await Promise.all([
        isEnded(scope, auth),
        scope
            .resolve(Modules.CUSTOMER)
            .listCustomers(
                { id: customerId },
                { select: ['id', 'email'], take: 1 },
            ),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles(
                { customer_id: customerId },
                { select: ['id', 'sessions_valid_after'], take: 1 },
            ),
    ]);
    return customer &&
        !hasSignedOut &&
        isIssuedAfter(auth, profile?.sessions_valid_after ?? null)
        ? { customerId, email: emailOf(customer) }
        : null;
}

export async function readCustomer(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
): Promise<SignedInCustomer | null> {
    if (auth?.actor_type !== CUSTOMER || !auth.actor_id) {
        return null;
    }
    const answers: Answers = answersOf.get(auth) ?? new WeakMap();
    answersOf.set(auth, answers);
    const answer = answers.get(scope) ?? findCustomer(scope, auth);
    answers.set(scope, answer);
    return answer;
}

export async function requireCustomer(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
): Promise<SignedInCustomer> {
    return (await readCustomer(scope, auth)) ?? throwUnauthorized();
}
