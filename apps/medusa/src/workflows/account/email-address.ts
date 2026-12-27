import type { MedusaContainer } from '@medusajs/framework/types';
import { LONGEST_EMAIL } from '@minomarkt/shared/values/lengths';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';

export function cleanAddress(email: string | null | undefined): string {
    return email?.trim().toLowerCase() ?? '';
}

export function isUsable(email: string): boolean {
    return email !== '' && email.length <= LONGEST_EMAIL;
}

export function isConfirmed(
    email: string | null | undefined,
    confirmedEmail: string | null | undefined,
): boolean {
    const cleaned = cleanAddress(email);
    return cleaned !== '' && cleaned === cleanAddress(confirmedEmail);
}

export function underAddressLocks<Result>(
    scope: MedusaContainer,
    emails: readonly string[],
    work: () => Promise<Result>,
): Promise<Result> {
    const keys = emails.flatMap(
        (email) => personKeys({ email }).emailKey ?? [],
    );
    return [...new Set(keys)]
        .toSorted()
        .reduceRight<() => Promise<Result>>(
            (inner, key) => () =>
                underSmallLock(scope, SmallLock.address(key), inner),
            work,
        )();
}
