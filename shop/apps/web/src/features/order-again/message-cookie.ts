import * as z from 'zod';

import { decodeCookie, readCookie } from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';

const MESSAGES_COOKIE = 'mino_messages';
const SECONDS_KEPT = 10 * 60;
const MOST_LETTERS = 3000;

const Sentences = z.array(z.string().min(1).max(1000)).max(50);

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

function isTooLong(sentences: readonly string[]): boolean {
    return encodeURIComponent(JSON.stringify(sentences)).length > MOST_LETTERS;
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

function readSentences(value: string): readonly string[] {
    try {
        const sentences: unknown = JSON.parse(decodeCookie(value) ?? '[]');
        return Sentences.safeParse(sentences).data ?? [];
    } catch {
        return [];
    }
}

export function takeSentences(): readonly string[] {
    const value = readCookie(document.cookie, MESSAGES_COOKIE);
    if (value === null) {
        return [];
    }
    writeCookie(MESSAGES_COOKIE, '', 0);
    return readSentences(value);
}
