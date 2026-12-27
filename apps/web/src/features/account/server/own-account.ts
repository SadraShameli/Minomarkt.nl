import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { cache } from 'react';

import { readAccount } from '~/server/shop';

export const OTHER_OWNER: Refusal = {
    code: ProblemCode.ChangedMeanwhile,
    values: { at: null, person: null, start: null, state: null },
};

export const readOwnAccount = cache(readAccount);

export async function readAccountOf(owner: Id): Promise<Account | Refusal> {
    const account = await readAccount();
    return isProblem(account) || account.customerId === owner
        ? account
        : OTHER_OWNER;
}
