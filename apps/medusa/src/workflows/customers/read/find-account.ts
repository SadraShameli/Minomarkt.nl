import type { MedusaContainer } from '@medusajs/framework/types';
import { ActorKind } from '@minomarkt/shared/values/people';

import { findPeople } from './find-people.ts';

const CUSTOMER_ID = /^cus_\w{1,60}$/;

export async function findAccountId(
    scope: MedusaContainer,
    idOrEmail: string,
): Promise<string | null> {
    if (CUSTOMER_ID.test(idOrEmail)) {
        return idOrEmail;
    }
    const wanted = idOrEmail.toLowerCase();
    const person = (await findPeople(scope, idOrEmail)).find(
        ({ contact, kind }) =>
            kind === ActorKind.Customer &&
            contact.email?.toLowerCase() === wanted,
    );
    return person?.customerId ?? null;
}
