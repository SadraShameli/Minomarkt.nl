import {
    isTooLong,
    MESSAGES_COOKIE,
    type PassedMessage,
    readPassed,
} from '~/components/messages/passed-message';
import { decodeCookie, readCookie } from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';

const SECONDS_KEPT = 10 * 60;

export interface MessageCookie {
    readonly name: typeof MESSAGES_COOKIE;
    readonly options: {
        readonly httpOnly: false;
        readonly maxAge: number;
        readonly path: '/';
        readonly sameSite: 'lax';
        readonly secure: true;
    };
    readonly value: string;
}

export function messageCookie(
    sentences: readonly string[],
): MessageCookie | null {
    const kept = [...sentences];
    while (kept.length > 0 && isTooLong(kept)) {
        kept.pop();
    }
    return kept.length === 0
        ? null
        : {
              name: MESSAGES_COOKIE,
              options: {
                  httpOnly: false,
                  maxAge: SECONDS_KEPT,
                  path: '/',
                  sameSite: 'lax',
                  secure: true,
              },
              value: JSON.stringify(kept),
          };
}

export function takeFromCookie(): readonly PassedMessage[] {
    const value = readCookie(document.cookie, MESSAGES_COOKIE);
    if (value === null) {
        return [];
    }
    writeCookie(MESSAGES_COOKIE, '', 0);
    return readPassed(decodeCookie(value));
}
