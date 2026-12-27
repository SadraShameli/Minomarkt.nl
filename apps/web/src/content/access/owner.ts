import { Role } from '@minomarkt/shared/values/people';
import type { PayloadRequest } from 'payload';

import { STAFF_STRATEGY, strategyOf } from '~/content/sign-in/strategy';

export function ownerOnly({
    req: { user },
}: {
    readonly req: PayloadRequest;
}): boolean {
    return strategyOf(user) === STAFF_STRATEGY && user?.role === Role.Owner;
}
