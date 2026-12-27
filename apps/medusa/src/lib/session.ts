import type { AuthContext } from '@medusajs/framework/http';
import { MedusaError } from '@medusajs/framework/utils';

export function throwUnauthorized(): never {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, 'Unauthorized');
}

export function isIssuedAfter(
    { iat }: Pick<AuthContext, 'iat'>,
    moment: Date | null,
): boolean {
    if (iat === undefined) {
        return false;
    }
    return moment === null || iat * 1000 > new Date(moment).getTime();
}
