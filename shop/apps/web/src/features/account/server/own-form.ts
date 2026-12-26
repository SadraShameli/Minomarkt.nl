import 'server-only';

import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';

import { ANOTHER_CUSTOMER, type AnotherCustomer } from '../form-answer';
import { readOwnAccount } from './own-account';

export async function forOwnerOfForm<Answer extends object>(
    customerId: Id,
    work: (owner: Account) => Promise<Answer | Refusal>,
): Promise<AnotherCustomer | Answer | Refusal> {
    const owner = await readOwnAccount();
    if (isProblem(owner)) {
        return owner;
    }
    return owner.customerId === customerId ? work(owner) : ANOTHER_CUSTOMER;
}
