import { unstable_isUnrecognizedActionError } from 'next/navigation';

import {
    GENERAL_FAULT,
    OUTDATED,
    TOO_SLOW,
} from '~/components/problem-text/general';

const LONGEST_WAIT_MS = 30_000;
export const LONGEST_WAIT_FOR_ORDER_MS = 50_000;

class TooSlow extends Error {}

export async function inTime<Answer>(
    answer: Promise<Answer>,
    longestWaitMs: number,
): Promise<Answer> {
    let clock: ReturnType<typeof setTimeout> | undefined;
    const tooSlow = new Promise<never>((_resolve, reject) => {
        clock = setTimeout(() => {
            reject(new TooSlow(`No answer in ${longestWaitMs} ms.`));
        }, longestWaitMs);
    });
    try {
        return await Promise.race([answer, tooSlow]);
    } finally {
        clearTimeout(clock);
    }
}

export async function answerInTime<Answer>(
    ask: () => Promise<Answer>,
    longestWaitMs = LONGEST_WAIT_MS,
): Promise<Answer | string> {
    try {
        return await inTime(ask(), longestWaitMs);
    } catch (error) {
        if (unstable_isUnrecognizedActionError(error)) {
            return OUTDATED;
        }
        return error instanceof TooSlow ? TOO_SLOW : GENERAL_FAULT;
    }
}
