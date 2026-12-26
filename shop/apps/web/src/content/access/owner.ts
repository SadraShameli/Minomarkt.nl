import { Role } from '@minomarkt/shared/values/people';
import type { PayloadRequest } from 'payload';

import { STAFF_STRATEGY } from '~/content/sign-in/strategy';

export function ownerOnly({
    req: { user },
}: {
    readonly req: PayloadRequest;
}): boolean {
    return user?._strategy === STAFF_STRATEGY && user.role === Role.Owner;
}
