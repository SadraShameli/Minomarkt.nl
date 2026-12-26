import { createHash, timingSafeEqual } from 'node:crypto';

function fingerprintOf(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}

export function isSameSecret(
    given: string | undefined,
    expected: string | null,
): boolean {
    const isSame = timingSafeEqual(
        fingerprintOf(given ?? ''),
        fingerprintOf(expected ?? ''),
    );
    return isSame && Boolean(given) && Boolean(expected);
}
