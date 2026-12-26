import { randomUUID } from 'node:crypto';

import { transform } from '@medusajs/framework/workflows-sdk';
import { acquireLockStep, releaseLockStep } from '@medusajs/medusa/core-flows';

const STAFF = 'staff';
const WAIT_SECONDS = 30;
const HOLD_SECONDS = 120;

export function withStaffLock<Result>(steps: () => Result): Result {
    const ownerId = transform({}, () => randomUUID());
    acquireLockStep({
        key: STAFF,
        ownerId,
        timeout: WAIT_SECONDS,
        ttl: HOLD_SECONDS,
    }).config({ name: 'acquire-staff-lock' });
    const result = steps();
    releaseLockStep({ key: STAFF, ownerId }).config({
        name: 'release-staff-lock',
    });
    return result;
}
