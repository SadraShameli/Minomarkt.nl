import { readCookie } from '~/features/consent/choice';

export const SIGNED_IN_MARKER = 'mino_signed_in';

export function signedInMark(): string | null {
    return readCookie(document.cookie, SIGNED_IN_MARKER);
}
