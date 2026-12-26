'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import { ActionInput, type Refusal } from '@minomarkt/shared/shapes/answers';

import { claimOrders } from '~/server/shop';

export async function submitClaim(
    claim: ActionInput,
): Promise<ClaimedOrders | Refusal> {
    const input = ActionInput.safeParse(claim);
    return input.success
        ? claimOrders(input.data)
        : { code: ProblemCode.Busy, values: {} };
}
