import { createHmac } from 'node:crypto';

const HASH_KEY = 'wp-sha384';
const KIND = '$wp';
const WORDPRESS_HASH = /^\$wp\$2y\$\d{2}\$[./A-Za-z0-9]{53}$/;
const HASH_OF_NOBODY =
    '$wp$2y$12$2/pwYspYbwcc19ncsZb2OerxXYXwTzb7IAu.rcIJaGKOTCs21CnpK';
const TAKEN_OFF: ReadonlySet<string> = new Set([
    ' ',
    '\t',
    '\n',
    '\r',
    '\0',
    '\v',
]);

export function trimPassword(password: string): string {
    let start = 0;
    let end = password.length;
    while (start < end && TAKEN_OFF.has(password.charAt(start))) {
        start += 1;
    }
    while (end > start && TAKEN_OFF.has(password.charAt(end - 1))) {
        end -= 1;
    }
    return password.slice(start, end);
}

export async function isWordpressPassword(
    password: string,
    stored: unknown,
): Promise<boolean> {
    const isKnownKind =
        typeof stored === 'string' && WORDPRESS_HASH.test(stored);
    const hash = isKnownKind ? stored : HASH_OF_NOBODY;
    const digest = createHmac('sha384', HASH_KEY)
        .update(trimPassword(password))
        .digest('base64');
    const matches = await Bun.password.verify(digest, hash.slice(KIND.length));
    return isKnownKind && matches;
}
