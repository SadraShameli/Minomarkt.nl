import type { MedusaRequest } from '@medusajs/framework/http';
import { visitorOf } from '@minomarkt/observability/visitor';
import type { LimitName } from '@minomarkt/shared/limits';

import { readEnvironment } from '~/environment';
import { isSameSecret } from '~/lib/same-secret';

const STAFF_ADDRESS = /^\/(?:admin|auth)\//;

export function hasSiteKey(request: MedusaRequest): boolean {
    return isSameSecret(request.get('x-site-key'), readEnvironment().SITE_KEY);
}

export function readVisitor(
    request: MedusaRequest,
    address: string,
    name: LimitName,
): string | null {
    if (hasSiteKey(request)) {
        return visitorOf(request.get('x-visitor-ip') ?? '', name);
    }
    return STAFF_ADDRESS.test(address)
        ? visitorOf(request.ip ?? '', name)
        : null;
}
