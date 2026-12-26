import type { AuthContext } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { isIssuedAfter, throwUnauthorized } from '../../../lib/session.ts';
import { PEOPLE_MODULE } from '../index.ts';
import type { PeopleService } from '../service.ts';

const CUSTOMER = 'customer';

export interface SignedInCustomer {
    readonly customerId: string;
}

export async function requireCustomer(
    scope: MedusaContainer,
    auth: AuthContext | undefined,
): Promise<SignedInCustomer> {
    if (auth?.actor_type !== CUSTOMER || !auth.actor_id) {
        throwUnauthorized();
    }
    const customerId = auth.actor_id;
    const [[customer], [profile]] = await Promise.all([
        scope
            .resolve(Modules.CUSTOMER)
            .listCustomers({ id: customerId }, { select: ['id'], take: 1 }),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles(
                { customer_id: customerId },
                { select: ['id', 'sessions_valid_after'], take: 1 },
            ),
    ]);
    if (
        !customer ||
        !isIssuedAfter(auth, profile?.sessions_valid_after ?? null)
    ) {
        throwUnauthorized();
    }
    return { customerId };
}
